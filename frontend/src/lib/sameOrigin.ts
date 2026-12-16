import type { NextRequest } from 'next/server';
import { getConfiguredSiteOrigin } from './siteUrl';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export type SameOriginCheckResult =
    | { ok: true }
    | { ok: false; status: 403; error: string };

function parseOrigin(raw: string | null | undefined): string | null {
    if (!raw) {
        return null;
    }

    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'null') {
        return null;
    }

    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return null;
        }
        return parsed.origin;
    } catch {
        return null;
    }
}

function getAllowedOrigins(request: NextRequest): Set<string> {
    const allowed = new Set<string>();

    const requestOrigin =
        parseOrigin(request.nextUrl?.origin) ?? parseOrigin(request.url);
    if (requestOrigin) {
        allowed.add(requestOrigin);
    }

    const configuredOrigin = getConfiguredSiteOrigin();
    if (configuredOrigin) {
        allowed.add(configuredOrigin);
    }

    return allowed;
}

/**
 * Verifies that state-changing requests (non-GET/HEAD/OPTIONS) originate from
 * the application itself (Issue #344).
 *
 * Accepts a request only when:
 * - `Origin` matches the app's own origin (and `Sec-Fetch-Site`, if present,
 *   is `'same-origin'`), or
 * - `Origin` is absent and `Sec-Fetch-Site` is `'same-origin'`.
 *
 * Rejects all other state-changing requests with HTTP 403 to prevent CSRF once
 * sessions are carried in cookies.
 */
export function checkSameOrigin(request: NextRequest): SameOriginCheckResult {
    const method = (request.method || 'GET').toUpperCase();
    if (SAFE_METHODS.has(method)) {
        return { ok: true };
    }

    const originHeader = request.headers?.get('origin') ?? null;
    const secFetchSite = request.headers?.get('sec-fetch-site')?.trim().toLowerCase() ?? null;

    if (originHeader !== null) {
        const parsedOrigin = parseOrigin(originHeader);
        const allowedOrigins = getAllowedOrigins(request);

        if (!parsedOrigin || !allowedOrigins.has(parsedOrigin)) {
            return {
                ok: false,
                status: 403,
                error: 'Cross-origin request forbidden',
            };
        }

        if (secFetchSite && secFetchSite !== 'same-origin') {
            return {
                ok: false,
                status: 403,
                error: 'Cross-origin request forbidden',
            };
        }

        return { ok: true };
    }

    if (secFetchSite === 'same-origin') {
        return { ok: true };
    }

    return {
        ok: false,
        status: 403,
        error: 'Cross-origin request forbidden',
    };
}
