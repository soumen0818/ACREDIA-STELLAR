import 'next/dist/server/node-environment';

import { NextRequest } from 'next/server';
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONSOLE_HEADER, readConsoleState } from '../src/lib/consoleSession';
import { config, proxy } from '../src/proxy';
import { authSession, invalidRefreshError, sessionCookieName, sessionCookieValue } from './fixtures/supabaseSession';

vi.mock('../src/lib/runtimeConfig', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../src/lib/runtimeConfig')>();
    return {
        ...actual,
        serverRuntimeConfig: {
            ...actual.serverRuntimeConfig,
            admin: { emailAllowlist: ['issuer@acredia.test'] },
        },
        runtimeConfig: {
            ...actual.runtimeConfig,
            supabase: { url: (await import('./fixtures/supabaseSession')).supabaseUrl, anonKey: 'test-anon-key' },
        },
    };
});

/**
 * src/proxy.ts gives every page a fresh CSP nonce and every request an ID
 * (docs/decisions/0007-csp-nonce-on-every-page.md). Next.js reads the nonce
 * from the CSP on the *request* and adds it to the scripts it renders, so the
 * policy must reach both the request and the response.
 */

function run(path = '/') {
    return proxy(new NextRequest(`https://acredia.test${path}`));
}

/** A request header the proxy forwards to rendering (NextResponse.next({ request })). */
function forwarded(response: Response, name: string): string | null {
    return response.headers.get(`x-middleware-request-${name}`);
}

function nonceIn(csp: string | null): string | undefined {
    return csp?.match(/'nonce-([^']+)'/)?.[1];
}

afterEach(() => vi.unstubAllGlobals());

describe('proxy', () => {
    it('puts the same CSP, with its nonce, on the response and the forwarded request', async () => {
        const response = await run();
        const csp = response.headers.get('Content-Security-Policy');
        const nonce = nonceIn(csp);

        expect(nonce).toBeTruthy();
        expect(forwarded(response, 'content-security-policy')).toBe(csp);
        expect(forwarded(response, 'x-nonce')).toBe(nonce);
        expect(csp).toContain(`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`);
    });

    it('generates an unpredictable nonce for every request', async () => {
        const responses = await Promise.all(Array.from({ length: 50 }, () => run()));
        const nonces = new Set(responses.map((response) => nonceIn(response.headers.get('Content-Security-Policy'))));
        expect(nonces.size).toBe(50);
        for (const nonce of nonces) {
            // A base64-encoded random UUID: 128 bits of randomness.
            expect(Buffer.from(nonce as string, 'base64').toString()).toMatch(
                /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
            );
        }
    });

    it('gives each request an ID, on the response and to the route', async () => {
        const response = await run('/api/verify/1');
        const id = response.headers.get('x-request-id');

        expect(id).toMatch(/^[0-9a-f-]{36}$/);
        expect(forwarded(response, 'x-request-id')).toBe(id);
        expect((await run('/api/verify/1')).headers.get('x-request-id')).not.toBe(id);
    });
});

describe('proxy session refresh', () => {
    const expiredCookie = `theme=light; ${sessionCookieName}=${sessionCookieValue(authSession(-300))}`;

    function request(path: string) {
        return new NextRequest(`https://acredia.test${path}`, { headers: { cookie: expiredCookie } });
    }

    it('forwards the refreshed cookies to rendering and the browser while keeping the CSP and request ID', async () => {
        const session = authSession();
        const fetchAuth = vi.fn().mockResolvedValueOnce(Response.json(session))
            .mockResolvedValueOnce(Response.json(session.user))
            .mockResolvedValueOnce(Response.json({ role: 'student' }));
        vi.stubGlobal('fetch', fetchAuth);

        const response = await proxy(request('/dashboard/credentials'));
        const refreshedValue = sessionCookieValue(session);

        expect(fetchAuth).toHaveBeenCalledTimes(3);
        expect(readConsoleState({ get: name => forwarded(response, name) })?.userRole).toBe('student');
        expect(response.cookies.get(sessionCookieName)).toMatchObject({ value: refreshedValue, sameSite: 'lax' });
        expect(forwarded(response, 'cookie')).toContain(`${sessionCookieName}=${refreshedValue}`);
        expect(forwarded(response, 'cookie')).toContain('theme=light');
        expect(response.headers.get('cache-control')).toContain('no-store');
        expect(forwarded(response, 'content-security-policy')).toBe(response.headers.get('content-security-policy'));
        expect(forwarded(response, 'x-request-id')).toBe(response.headers.get('x-request-id'));
    });

    it('clears invalid session cookies on the redirect', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json(invalidRefreshError, { status: 400 })));

        const response = await proxy(request('/admin'));
        expect(response.cookies.get(sessionCookieName)).toMatchObject({ value: '', maxAge: 0 });
        expect(response.headers.get('location')).toBe('https://acredia.test/auth/login?next=%2Fadmin');
    });

    it.each(['/about', '/claim', '/dashboard-preview', '/api/verify/1', '/api/credentials/share/token'])(
        'skips Supabase for public path %s even when a stale cookie is present',
        async (path) => {
            const fetchAuth = vi.fn();
            vi.stubGlobal('fetch', fetchAuth);
            expect((await proxy(request(path))).cookies.getAll()).toEqual([]);
            expect(fetchAuth).not.toHaveBeenCalled();
        },
    );
});

describe('proxy matcher', () => {
    const matches = (url: string, headers?: Record<string, string>) =>
        unstable_doesMiddlewareMatch({ config, url, headers });

    it('runs for pages, including the static marketing pages, and for API routes', () => {
        for (const url of ['/', '/about', '/legal/privacy', '/verify', '/dashboard', '/admin/authorize', '/api/verify/1']) {
            expect(matches(url), url).toBe(true);
        }
    });

    it('skips build assets, the image optimizer and image files', () => {
        for (const url of ['/_next/static/chunks/main.js', '/_next/image?url=%2Flogo.png&w=64&q=75', '/favicon.ico', '/logo.png', '/auth-illustration.png']) {
            expect(matches(url), url).toBe(false);
        }
    });

    it('skips public next/link prefetches and keeps session refresh available to console prefetches', () => {
        expect(matches('/about', { 'next-router-prefetch': '1' })).toBe(false);
        expect(matches('/about', { purpose: 'prefetch' })).toBe(false);
        expect(matches('/dashboard/credentials', { 'next-router-prefetch': '1' })).toBe(true);
        expect(matches('/admin', { purpose: 'prefetch' })).toBe(true);
        // A normal navigation to the same page still gets its nonce.
        expect(matches('/about', { rsc: '1' })).toBe(true);
    });
});

describe('console access', () => {
    it.each(['/dashboard', '/dashboard/issue?draft=1&step=2', '/admin', '/admin/authorize'])(
        'redirects signed-out requests before rendering %s',
        async (path) => {
            expect(unstable_doesMiddlewareMatch({ config, url: path })).toBe(true);
            const response = await run(path);
            expect(response.status).toBe(307);
            expect(response.headers.get('location')).toBe(
                'https://acredia.test/auth/login?next=' + encodeURIComponent(path),
            );
            expect(response.headers.get('x-middleware-next')).toBeNull();
            expect(nonceIn(response.headers.get('content-security-policy'))).toBeTruthy();
            expect(response.headers.get('x-request-id')).toBeTruthy();
        },
    );

    it.each(['/', '/auth/login', '/dashboard-preview', '/administrator', '/api/admin/users', '/api/institution/students'])(
        'passes through %s without a login redirect',
        async (path) => {
            const response = await run(path);
            expect(response.headers.get('x-middleware-next')).toBe('1');
            expect(response.headers.get('location')).toBeNull();
        },
    );
});

describe('server console roles', () => {
    it.each([
        ['student', '/dashboard/issue', '/dashboard'],
        ['institution', '/dashboard/wallet', '/dashboard'],
        ['student', '/admin', '/dashboard'],
        ['admin', '/dashboard', '/admin'],
        ['institution', '/dashboard/team', null],
        ['student', '/dashboard/settings', null],
        ['admin', '/admin/institutions', null],
    ])('checks the verified %s role for %s', async (role, path, destination) => {
        const session = authSession();
        vi.stubGlobal('fetch', vi.fn()
            .mockResolvedValueOnce(Response.json(session.user))
            .mockResolvedValueOnce(Response.json({ role }))
            .mockResolvedValueOnce(Response.json({ institution_id: 'inst', status: 'active', role: 'owner' }))
            .mockResolvedValueOnce(Response.json({ id: 'inst', name: 'Academy', status: 'verified' })));
        const request = new NextRequest(`https://acredia.test${path}`, {
            headers: {
                cookie: `${sessionCookieName}=${sessionCookieValue(session)}`,
                [CONSOLE_HEADER]: 'forged',
            },
        });
        const response = await proxy(request);
        if (destination) {
            expect(response.headers.get('location')).toBe(`https://acredia.test${destination}`);
        } else {
            expect(response.headers.get('x-middleware-next')).toBe('1');
            expect(readConsoleState({ get: name => forwarded(response, name) })?.userRole).toBe(role);
        }
    });
});
