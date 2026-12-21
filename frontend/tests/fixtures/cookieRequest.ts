import { NextRequest, NextResponse } from 'next/server';
import { vi } from 'vitest';
import { authSession, sessionCookieValue } from './supabaseSession';

/** Session cookie for the `https://example.supabase.co` project the guard tests configure. */
export const exampleCookieName = 'sb-example-auth-token';
export const exampleSession = authSession();
export const exampleCookieValue = sessionCookieValue(exampleSession);
export const exampleCookieHeader = `${exampleCookieName}=${exampleCookieValue}`;

/** `next/headers` cookie store carrying the example session, for `vi.mock('next/headers')`. */
export async function sessionCookieStore() {
    const store = new NextResponse().cookies;
    store.set(exampleCookieName, exampleCookieValue);
    return store;
}

/** Request carrying the session cookie. Pass `origin` in `headers` for same-origin writes. */
export function cookieRequest(
    method: string,
    headers: Record<string, string> = {},
    url = 'https://acredia.test/api/protected',
): NextRequest {
    return new NextRequest(url, { method, headers: { cookie: exampleCookieHeader, ...headers } });
}

/** Auth surface `@supabase/ssr` needs from a mocked supabase-js `createClient` to read the cookie session. */
export function cookieSessionAuth<T>(getUser: T) {
    return {
        onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
        getSession: vi.fn(async () => ({ data: { session: exampleSession }, error: null })),
        getUser,
    };
}
