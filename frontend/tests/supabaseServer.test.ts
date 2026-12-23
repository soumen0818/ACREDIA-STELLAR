import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { E2E_SESSION_COOKIE } from './fixtures/e2eSessionCookie';
import { authSession, invalidRefreshError, sessionCookieName, sessionCookieValue, sessionUser } from './fixtures/supabaseSession';
import { getServerSession } from '../src/lib/supabaseServer';
import { requireAuthenticatedRequest } from '../src/lib/serverAuth';

vi.mock('next/headers', () => ({ cookies: vi.fn() }));
vi.mock('../src/lib/runtimeConfig', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../src/lib/runtimeConfig')>();
    return {
        ...actual,
        runtimeConfig: {
            ...actual.runtimeConfig,
            supabase: { url: (await import('./fixtures/supabaseSession')).supabaseUrl, anonKey: 'test-anon-key' },
        },
    };
});

let store: NextResponse['cookies'];
const fetchAuth = vi.fn<typeof fetch>();

beforeEach(() => {
    store = new NextResponse().cookies;
    // The real Next store has additional methods the adapter does not use.
    vi.mocked(cookies).mockResolvedValue(store as Awaited<ReturnType<typeof cookies>>);
    fetchAuth.mockReset();
    vi.stubGlobal('fetch', fetchAuth);
    vi.stubEnv('NEXT_PUBLIC_E2E', '');
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe('getServerSession', () => {
    it('returns the identity verified by Auth, not the user stored in the cookie', async () => {
        const session = authSession();
        store.set(sessionCookieName, sessionCookieValue({ ...session, user: { ...sessionUser, id: 'unverified-cookie-user' } }));
        fetchAuth.mockResolvedValueOnce(Response.json(sessionUser));

        await expect(getServerSession()).resolves.toEqual({ user: sessionUser, accessToken: session.access_token });
        expect(fetchAuth).toHaveBeenCalledOnce();
        expect(fetchAuth).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/v1\/user$/), expect.objectContaining({
            headers: expect.objectContaining({ Authorization: `Bearer ${session.access_token}` }),
        }));
    });

    it('returns null without calling Auth when signed out', async () => {
        store.set('unrelated', 'cookie');
        await expect(getServerSession()).resolves.toBeNull();
        expect(fetchAuth).not.toHaveBeenCalled();
    });

    it('refreshes an expired session, validates the new token, and rotates the cookie', async () => {
        const session = authSession();
        store.set(sessionCookieName, sessionCookieValue(authSession(-300)));
        fetchAuth.mockResolvedValueOnce(Response.json(session)).mockResolvedValueOnce(Response.json(sessionUser));

        await expect(getServerSession()).resolves.toEqual({ user: sessionUser, accessToken: session.access_token });
        expect(fetchAuth).toHaveBeenNthCalledWith(1, expect.stringContaining('grant_type=refresh_token'), expect.anything());
        expect(store.get(sessionCookieName)).toMatchObject({ sameSite: 'lax', value: sessionCookieValue(session) });
    });

    it('expires the cookie when its refresh token is invalid', async () => {
        store.set(sessionCookieName, sessionCookieValue(authSession(-300)));
        fetchAuth.mockResolvedValueOnce(Response.json(invalidRefreshError, { status: 400 }));

        await expect(getServerSession()).resolves.toBeNull();
        expect(store.get(sessionCookieName)).toMatchObject({ value: '', maxAge: 0 });
        expect(fetchAuth).toHaveBeenCalledOnce();
    });

    it('rejects a token the Auth server will not verify', async () => {
        store.set(sessionCookieName, sessionCookieValue(authSession()));
        fetchAuth.mockResolvedValueOnce(Response.json({ code: 'bad_jwt', msg: 'Invalid JWT' }, { status: 401 }));

        await expect(getServerSession()).resolves.toBeNull();
    });

    it('reads the B1 cookie in an E2E build without calling Auth', async () => {
        vi.stubEnv('NEXT_PUBLIC_E2E', 'true');
        const fixture = { user: { id: 'test-user', email: 'test@acredia.test' }, role: 'institution' };
        store.set(E2E_SESSION_COOKIE, JSON.stringify(fixture));

        await expect(getServerSession()).resolves.toEqual({ ...fixture, accessToken: null });
        expect(fetchAuth).not.toHaveBeenCalled();
    });

    it('ignores the B1 cookie in production even with the E2E flag enabled', async () => {
        vi.stubEnv('NODE_ENV', 'production');
        vi.stubEnv('NEXT_PUBLIC_E2E', 'true');
        store.set(E2E_SESSION_COOKIE, JSON.stringify({ user: { id: 'test-user', email: 'test@acredia.test' }, role: 'admin' }));

        await expect(getServerSession()).resolves.toBeNull();
        expect(fetchAuth).not.toHaveBeenCalled();
    });
});

describe('cookie authentication for route handlers', () => {
    function requestWithSession(origin: string) {
        const session = authSession();
        const value = sessionCookieValue(session);
        store.set(sessionCookieName, value);
        const request = new NextRequest('https://acredia.test/api/account/erase', {
            method: 'POST',
            headers: { origin, cookie: `${sessionCookieName}=${value}` },
        });
        return { request, accessToken: session.access_token };
    }

    it('uses the verified cookie session when a same-origin request sends no bearer token', async () => {
        const { request, accessToken } = requestWithSession('https://acredia.test');
        fetchAuth.mockResolvedValueOnce(Response.json(sessionUser));

        await expect(requireAuthenticatedRequest(request)).resolves.toEqual({
            ok: true,
            accessToken,
            user: sessionUser,
            userId: sessionUser.id,
        });
    });

    it('rejects cross-origin cookie-authenticated writes before checking the session', async () => {
        const { request } = requestWithSession('https://other.test');

        await expect(requireAuthenticatedRequest(request)).resolves.toMatchObject({ ok: false, status: 403 });
        expect(fetchAuth).not.toHaveBeenCalled();
    });
});

it('writes a readable session cookie when the email callback verifies an OTP', async () => {
    const { GET } = await import('../src/app/auth/confirm/route');
    const session = authSession();
    fetchAuth.mockResolvedValueOnce(Response.json(session));
    const response = await GET(new Request(
        'https://acredia.test/auth/confirm?type=invite&token_hash=fixture&next=/auth/accept-invite',
    ));
    expect(response.headers.get('location')).toBe('https://acredia.test/auth/accept-invite');
    expect(store.get(sessionCookieName)?.value).toBeTruthy();
    fetchAuth.mockResolvedValueOnce(Response.json(sessionUser));
    await expect(getServerSession()).resolves.toEqual({ user: sessionUser, accessToken: session.access_token });
});
