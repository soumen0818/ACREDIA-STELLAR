import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALLOWED_AUTH_REDIRECT_PREFIXES,
  DEFAULT_AUTH_REDIRECT,
  buildAuthRedirect,
  getFriendlyPasswordResetError,
  getPasswordRequirements,
  isEmailConfirmationError,
  isEmailRateLimitError,
  sanitizeAuthRedirect,
  validateRegistrationInput,
} from '../src/lib/authFlow';

function collectAppPageRoutes(appDir: string): Set<string> {
  const routes = new Set<string>();

  const walk = (dir: string, segments: string[]) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        // Route groups such as `(console)` organize files without changing the URL.
        const nextSegments = /^\(.+\)$/.test(entry.name) ? segments : [...segments, entry.name];
        walk(join(dir, entry.name), nextSegments);
      } else if (/^page\.(tsx|ts|jsx|js)$/.test(entry.name)) {
        routes.add(`/${segments.join('/')}`);
      }
    }
  };

  walk(appDir, []);
  return routes;
}

function routeExists(pathname: string, pageRoutes: Set<string>): boolean {
  if (pageRoutes.has(pathname)) {
    return true;
  }

  for (const route of pageRoutes) {
    if (!route.includes('[')) {
      continue;
    }

    const pattern = route
      .split('/')
      .map((segment) => {
        if (/^\[\.\.\..+\]$/.test(segment)) {
          return '.+';
        }
        if (/^\[.+\]$/.test(segment)) {
          return '[^/]+';
        }
        return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      })
      .join('/');

    if (new RegExp(`^${pattern}$`).test(pathname)) {
      return true;
    }
  }

  return false;
}

function collectSourceFiles(dir: string): string[] {
  const files: string[] = [];

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }

  return files;
}

function resolveImportPath(fromFile: string, specifier: string, srcDir: string): string | null {
  const basePath = specifier.startsWith('@/')
    ? join(srcDir, specifier.slice(2))
    : specifier.startsWith('.')
      ? resolve(dirname(fromFile), specifier)
      : null;

  if (!basePath) {
    return null;
  }

  for (const candidate of [basePath, `${basePath}.ts`, `${basePath}.tsx`, join(basePath, 'index.ts')]) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  return null;
}

function extractRedirectUrlLiterals(snippet: string): string[] {
  const literals: string[] = [];
  const literalRegex = /`([^`]*)`|'([^']*)'|"([^"]*)"/g;

  for (const match of snippet.matchAll(literalRegex)) {
    const value = match[1] ?? match[2] ?? match[3];
    if (value && /^(?:\/(?!\/)|\$\{[^}]+\}\/|https?:\/\/[^/]+\/)/.test(value)) {
      literals.push(value);
    }
  }

  return literals;
}

function extractRedirectSnippets(content: string): string[] {
  const snippets: string[] = [];

  for (const match of content.matchAll(/\b(?:const|let)\s+redirectTo\s*=\s*([\s\S]*?);/g)) {
    snippets.push(match[1]);
  }

  for (const match of content.matchAll(/\bredirectTo\s*:/g)) {
    let index = (match.index ?? 0) + match[0].length;
    let templateDepth = 0;
    let quote: string | null = null;
    const start = index;

    while (index < content.length) {
      const ch = content[index];

      if (quote) {
        if (ch === '\\') {
          index += 2;
          continue;
        }
        if (quote === '`' && ch === '$' && content[index + 1] === '{') {
          templateDepth += 1;
          index += 2;
          continue;
        }
        if (ch === quote && templateDepth === 0) {
          quote = null;
        }
        index += 1;
        continue;
      }

      if (templateDepth > 0) {
        if (ch === '}') {
          templateDepth -= 1;
        }
        index += 1;
        continue;
      }

      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch;
        index += 1;
        continue;
      }

      if (ch === ',' || ch === '}' || ch === ';') {
        break;
      }

      index += 1;
    }

    snippets.push(content.slice(start, index));
  }

  return snippets;
}

function extractHelperBody(fileContent: string, helperName: string): string | null {
  const escaped = helperName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const fnMatch = new RegExp(
    `(?:export\\s+)?(?:async\\s+)?function\\s+${escaped}\\b[^{]*\\{([\\s\\S]*?)\\n\\}`,
  ).exec(fileContent);

  return fnMatch?.[1] ?? null;
}

function collectApiRedirectUrls(apiDir: string, srcDir: string): Array<{ file: string; rawUrl: string }> {
  const discovered: Array<{ file: string; rawUrl: string }> = [];

  for (const filePath of collectSourceFiles(apiDir)) {
    const content = readFileSync(filePath, 'utf8');
    const relFile = relative(srcDir, filePath).replace(/\\/g, '/');

    const imports = new Map<string, string>();
    for (const imp of content.matchAll(/import\s+\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]/g)) {
      const resolved = resolveImportPath(filePath, imp[2], srcDir);
      if (!resolved) {
        continue;
      }
      for (const spec of imp[1].split(',')) {
        const name = spec.trim().split(/\s+as\s+/).pop()?.trim();
        if (name) {
          imports.set(name, resolved);
        }
      }
    }

    for (const snippet of extractRedirectSnippets(content)) {
      let urls = extractRedirectUrlLiterals(snippet);

      if (urls.length === 0) {
        const callMatch = /\b([A-Za-z_$][\w$]*)\s*\(/.exec(snippet);
        if (callMatch) {
          const helperName = callMatch[1];
          const helperFile = imports.get(helperName);
          const helperSource = helperFile ? readFileSync(helperFile, 'utf8') : content;
          const helperBody = extractHelperBody(helperSource, helperName);
          if (helperBody) {
            urls = extractRedirectUrlLiterals(helperBody);
          }
        }
      }

      for (const rawUrl of urls) {
        discovered.push({ file: relFile, rawUrl });
      }
    }
  }

  return discovered;
}

describe('auth flow helpers', () => {
  it('allows served redirect prefixes and preserves query strings', () => {
    expect(ALLOWED_AUTH_REDIRECT_PREFIXES).toEqual([
      '/dashboard',
      '/admin',
      '/claim',
      '/credentials/',
      '/verify',
    ]);

    expect(sanitizeAuthRedirect('/dashboard')).toBe('/dashboard');
    expect(sanitizeAuthRedirect('/dashboard?tab=credentials')).toBe('/dashboard?tab=credentials');
    expect(sanitizeAuthRedirect('/dashboard/students')).toBe('/dashboard/students');
    expect(sanitizeAuthRedirect('/admin')).toBe('/admin');
    expect(sanitizeAuthRedirect('/admin/institutions/123')).toBe('/admin/institutions/123');
    expect(sanitizeAuthRedirect('/claim')).toBe('/claim');
    expect(sanitizeAuthRedirect('/claim?step=connect')).toBe('/claim?step=connect');
    expect(sanitizeAuthRedirect('/credentials/tok-123')).toBe('/credentials/tok-123');
    expect(sanitizeAuthRedirect('/verify')).toBe('/verify');
    expect(sanitizeAuthRedirect('/verify?token=abc')).toBe('/verify?token=abc');
    expect(sanitizeAuthRedirect(encodeURIComponent('/dashboard/students?tab=1'))).toBe(
      '/dashboard/students?tab=1'
    );
    expect(buildAuthRedirect('/dashboard', '?tab=issued')).toBe(
      '/auth/login?next=%2Fdashboard%3Ftab%3Dissued'
    );
  });

  it('falls back to the default for /student, unknown paths, and auth routes', () => {
    for (const path of [
      '/student',
      '/student/credentials',
      '/unknown',
      '/credentials',
      '/dashboard-evil',
      '/administer',
      '/claimant',
      '/verify-fake',
      '/dashboard/../student',
      '/auth/login?next=/dashboard',
      '/auth/register',
      '/auth/forgot-password',
      '/auth/reset-password',
      '',
      null,
      undefined,
    ]) {
      expect(sanitizeAuthRedirect(path)).toBe(DEFAULT_AUTH_REDIRECT);
    }
  });

  it('rejects external, protocol-relative, backslash, and malformed URLs', () => {
    for (const badTarget of [
      'https://evil.example',
      'http://evil.example/dashboard',
      '//evil.example',
      '//evil.example/dashboard',
      '///evil.example',
      '/\\evil.example',
      'javascript:alert(1)',
      '%E0%A4%A',
    ]) {
      expect(sanitizeAuthRedirect(badTarget)).toBe(DEFAULT_AUTH_REDIRECT);
    }
  });

  it('points every redirectTo built under src/app/api to an existing page', () => {
    const srcDir = join(process.cwd(), 'src');
    const appDir = join(srcDir, 'app');
    const apiDir = join(appDir, 'api');
    const pageRoutes = collectAppPageRoutes(appDir);
    const redirectTargets = collectApiRedirectUrls(apiDir, srcDir);

    expect(redirectTargets.length).toBeGreaterThan(0);

    for (const { file, rawUrl } of redirectTargets) {
      const normalized = rawUrl.replace(/^\$\{[^}]+\}/, 'https://acredia.test');
      const parsed = new URL(normalized, 'https://acredia.test');

      expect(
        parsed.pathname === '/auth/confirm' || routeExists(parsed.pathname, pageRoutes),
        `${file}: redirectTo path "${parsed.pathname}" does not match an existing page`,
      ).toBe(true);

      const nextParam = parsed.searchParams.get('next');
      if (nextParam !== null) {
        const nextUrl = new URL(nextParam, 'https://acredia.test');
        expect(
          routeExists(nextUrl.pathname, pageRoutes),
          `${file}: redirectTo next="${nextParam}" does not match an existing page`,
        ).toBe(true);
        expect(
          sanitizeAuthRedirect(nextParam, parsed.pathname === '/auth/confirm'),
          `${file}: redirectTo next="${nextParam}" must pass sanitizeAuthRedirect`,
        ).toBe(nextParam);
      }
    }

    const studentInviteRedirects = redirectTargets.filter(
      (entry) => entry.file === 'app/api/institution/students/[id]/invite/route.ts',
    );
    expect(studentInviteRedirects).toHaveLength(1);
    expect(studentInviteRedirects[0].rawUrl).toContain('/auth/confirm?next=/auth/accept-invite');
  });

  it('validates registration fields before Supabase signup', () => {
    const validInput = {
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'Credential1',
      confirmPassword: 'Credential1',
    };

    expect(validateRegistrationInput(validInput)).toBe('');
    expect(validateRegistrationInput({ ...validInput, name: '' })).toBe('Please enter your name.');
    expect(validateRegistrationInput({ ...validInput, email: 'ada' })).toBe(
      'Please enter a valid email address.'
    );
    expect(validateRegistrationInput({ ...validInput, password: 'credential1', confirmPassword: 'credential1' })).toBe(
      'Password must include one uppercase letter.'
    );
    expect(validateRegistrationInput({ ...validInput, confirmPassword: 'Credential2' })).toBe(
      'Passwords do not match.'
    );
  });

  it('reports password requirements for inline UI feedback', () => {
    expect(getPasswordRequirements('Credential1').every((requirement) => requirement.isMet)).toBe(true);
    expect(getPasswordRequirements('short').filter((requirement) => !requirement.isMet).map((requirement) => requirement.id)).toEqual([
      'length',
      'uppercase',
      'number',
    ]);
  });

  it('detects login errors that can be solved by email verification', () => {
    expect(isEmailConfirmationError('Email not confirmed')).toBe(true);
    expect(isEmailConfirmationError('Please confirm your email before signing in')).toBe(true);
    expect(isEmailConfirmationError('Invalid login credentials')).toBe(false);
  });

  it('detects email rate limit and deliverability throttling errors', () => {
    expect(isEmailRateLimitError('over_email_send_rate_limit')).toBe(true);
    expect(isEmailRateLimitError('Email rate limit exceeded')).toBe(true);
    expect(isEmailRateLimitError('Hourly limit reached for email sending')).toBe(true);
    expect(isEmailRateLimitError('Invalid password')).toBe(false);
  });

  it('provides actionable guidance when password reset email is throttled', () => {
    const rateLimitMsg = getFriendlyPasswordResetError(new Error('over_email_send_rate_limit'));
    expect(rateLimitMsg).toContain('direct single-use recovery link');
    expect(rateLimitMsg).toContain('throttled or rate-limited');

    const genericMsg = getFriendlyPasswordResetError(new Error('User not found'));
    expect(genericMsg).toBe('User not found');
  });
});

