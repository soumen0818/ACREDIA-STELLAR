import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkSameOrigin } from '../src/lib/sameOrigin';
import { cookieRequest as makeRequest } from './fixtures/cookieRequest';

type SupabaseMockState = {
    userId: string;
    email: string;
    profileRole: 'admin' | 'institution' | 'student';
};

const state: SupabaseMockState = {
    userId: 'user-1',
    email: 'admin@example.com',
    profileRole: 'admin',
};

const getUserMock = vi.fn(async () => ({
    data: { user: { id: state.userId, email: state.email } },
    error: null,
}));

vi.mock('@supabase/supabase-js', async () => {
    const { cookieSessionAuth } = await import('./fixtures/cookieRequest');
    return {
    createClient: vi.fn((_url: string, key: string) => {
        if (key === 'anon-key') {
            return { auth: cookieSessionAuth(getUserMock) };
        }

        return {
            auth: {
                admin: {
                    getUserById: vi.fn(async () => ({
                        data: { user: { id: state.userId, email: state.email } },
                        error: null,
                    })),
                },
            },
            from: vi.fn((table: string) => {
                const resolve = async () => {
                    if (table === 'profiles') {
                        return { data: { role: state.profileRole }, error: null };
                    }
                    if (table === 'institution_users') {
                        return {
                            data:
                                state.profileRole === 'institution'
                                    ? {
                                          institution_id: 'inst-1',
                                          role: 'owner',
                                          status: 'active',
                                      }
                                    : null,
                            error: null,
                        };
                    }
                    return { data: null, error: null };
                };

                const builder: Record<string, unknown> = {};
                for (const method of ['select', 'eq', 'in', 'order', 'limit']) {
                    builder[method] = vi.fn(() => builder);
                }
                builder.maybeSingle = vi.fn(resolve);
                builder.single = vi.fn(resolve);
                return builder;
            }),
        };
    }),
    };
});
vi.mock('next/headers', async () => ({
    cookies: (await import('./fixtures/cookieRequest')).sessionCookieStore,
}));
// @supabase/ssr is externalized, so its own import of supabase-js bypasses the mock above.
vi.mock('@supabase/ssr', async () => ({
    createServerClient: async (url: string, key: string) =>
        (await import('@supabase/supabase-js')).createClient(url, key),
}));

describe('checkSameOrigin', () => {
    const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    const originalVercelUrl = process.env.VERCEL_URL;

    beforeEach(() => {
        delete process.env.NEXT_PUBLIC_SITE_URL;
        delete process.env.VERCEL_URL;
    });

    afterEach(() => {
        if (originalSiteUrl === undefined) {
            delete process.env.NEXT_PUBLIC_SITE_URL;
        } else {
            process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
        }
        if (originalVercelUrl === undefined) {
            delete process.env.VERCEL_URL;
        } else {
            process.env.VERCEL_URL = originalVercelUrl;
        }
    });

    it('allows safe methods regardless of Origin or Sec-Fetch-Site', () => {
        for (const method of ['GET', 'HEAD', 'OPTIONS']) {
            expect(
                checkSameOrigin(
                    makeRequest(method, {
                        origin: 'https://evil.example',
                        'sec-fetch-site': 'cross-site',
                    }),
                ),
            ).toEqual({ ok: true });
        }
    });

    it('accepts state-changing requests with a matching Origin or Sec-Fetch-Site: same-origin', () => {
        for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
            expect(
                checkSameOrigin(makeRequest(method, { origin: 'https://acredia.test' })),
            ).toEqual({ ok: true });
        }

        expect(
            checkSameOrigin(
                makeRequest('POST', {
                    origin: 'https://acredia.test',
                    'sec-fetch-site': 'same-origin',
                }),
            ),
        ).toEqual({ ok: true });

        expect(
            checkSameOrigin(makeRequest('POST', { 'sec-fetch-site': 'same-origin' })),
        ).toEqual({ ok: true });
    });

    it('accepts the browser-visible Host origin when Next reports a different hostname', () => {
        // `next dev` binds to localhost, so nextUrl says localhost while a browser
        // on 127.0.0.1 sends Origin/Host 127.0.0.1. The Host header is set by the
        // victim's browser to the app itself, so it cannot be steered by a
        // cross-site page and is a safe second source of the app's own origin.
        expect(
            checkSameOrigin(
                makeRequest(
                    'POST',
                    {
                        origin: 'http://127.0.0.1:3298',
                        host: '127.0.0.1:3298',
                        'sec-fetch-site': 'same-origin',
                    },
                    'http://localhost:3298/api/protected',
                ),
            ),
        ).toEqual({ ok: true });

        // The Host origin keeps the request's scheme: http Origin vs https app fails.
        expect(
            checkSameOrigin(
                makeRequest('POST', { origin: 'http://acredia.test', host: 'acredia.test' }),
            ),
        ).toMatchObject({ ok: false, status: 403 });

        // A Host header never admits an unrelated Origin.
        expect(
            checkSameOrigin(
                makeRequest('POST', { origin: 'https://evil.example', host: 'acredia.test' }),
            ),
        ).toMatchObject({ ok: false, status: 403 });
    });

    it('accepts the configured NEXT_PUBLIC_SITE_URL origin behind a proxy', () => {
        process.env.NEXT_PUBLIC_SITE_URL = 'https://app.acredia.org';

        expect(
            checkSameOrigin(
                makeRequest(
                    'POST',
                    { origin: 'https://app.acredia.org' },
                    'http://localhost:3000/api/protected',
                ),
            ),
        ).toEqual({ ok: true });
    });

    it('rejects state-changing requests from cross-origin, null, or missing headers with 403', () => {
        const rejectedCases: Array<[string, Record<string, string>]> = [
            ['POST', { origin: 'https://evil.example' }],
            ['PUT', { origin: 'https://evil.example' }],
            ['PATCH', { origin: 'http://acredia.test' }],
            ['DELETE', { origin: 'https://acredia.test:8443' }],
            ['POST', { origin: 'https://acredia.test.evil.example' }],
            ['POST', { origin: 'null' }],
            ['POST', { origin: 'not-a-url' }],
            ['POST', { origin: 'https://evil.example', 'sec-fetch-site': 'same-origin' }],
            ['POST', { origin: 'https://acredia.test', 'sec-fetch-site': 'cross-site' }],
            ['POST', { 'sec-fetch-site': 'cross-site' }],
            ['POST', { 'sec-fetch-site': 'same-site' }],
            ['POST', { 'sec-fetch-site': 'none' }],
            ['POST', {}],
        ];

        for (const [method, headers] of rejectedCases) {
            expect(checkSameOrigin(makeRequest(method, headers))).toEqual({
                ok: false,
                status: 403,
                error: 'Cross-origin request forbidden',
            });
        }
    });
});

describe('serverAuth wrappers same-origin enforcement', () => {
    async function loadServerAuth() {
        vi.resetModules();
        process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
        process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';
        process.env.ADMIN_EMAIL_ALLOWLIST = 'admin@example.com';

        return import('../src/lib/serverAuth');
    }

    beforeEach(() => {
        getUserMock.mockClear();
        state.userId = 'user-1';
        state.email = 'admin@example.com';
        state.profileRole = 'admin';
    });

    it('requireAuthenticatedRequest rejects cross-origin POST with 403 and allows same-origin POST and GET', async () => {
        const { requireAuthenticatedRequest } = await loadServerAuth();

        await expect(
            requireAuthenticatedRequest(
                makeRequest('POST', { origin: 'https://evil.example' }),
            ),
        ).resolves.toEqual({
            ok: false,
            status: 403,
            error: 'Cross-origin request forbidden',
        });
        expect(getUserMock).not.toHaveBeenCalled();

        await expect(
            requireAuthenticatedRequest(
                makeRequest('POST', { origin: 'https://acredia.test' }),
            ),
        ).resolves.toMatchObject({ ok: true, userId: 'user-1' });

        await expect(
            requireAuthenticatedRequest(
                makeRequest('GET', { origin: 'https://evil.example' }),
            ),
        ).resolves.toMatchObject({ ok: true, userId: 'user-1' });
    });

    it('verifySession rejects cross-origin POST and allows same-origin POST and GET', async () => {
        const { verifySession } = await loadServerAuth();

        await expect(
            verifySession(makeRequest('POST', { origin: 'https://evil.example' })),
        ).resolves.toBeNull();
        expect(getUserMock).not.toHaveBeenCalled();

        await expect(
            verifySession(makeRequest('POST', { 'sec-fetch-site': 'same-origin' })),
        ).resolves.toMatchObject({ userId: 'user-1' });

        await expect(
            verifySession(makeRequest('GET', { origin: 'https://evil.example' })),
        ).resolves.toMatchObject({ userId: 'user-1' });
    });

    it('requireInstitutionRequest rejects cross-origin POST with 403 and allows same-origin POST and GET', async () => {
        state.profileRole = 'institution';
        state.email = 'issuer@university.edu';
        const { requireInstitutionRequest } = await loadServerAuth();

        await expect(
            requireInstitutionRequest(
                makeRequest('POST', { origin: 'https://evil.example' }),
            ),
        ).resolves.toEqual({
            ok: false,
            status: 403,
            error: 'Cross-origin request forbidden',
        });
        expect(getUserMock).not.toHaveBeenCalled();

        await expect(
            requireInstitutionRequest(
                makeRequest('POST', { origin: 'https://acredia.test' }),
            ),
        ).resolves.toMatchObject({
            ok: true,
            userId: 'user-1',
            institutionId: 'inst-1',
            memberRole: 'owner',
        });

        await expect(
            requireInstitutionRequest(
                makeRequest('GET', { origin: 'https://evil.example' }),
            ),
        ).resolves.toMatchObject({
            ok: true,
            userId: 'user-1',
            institutionId: 'inst-1',
        });
    });

    it('requireAdminRequest rejects cross-origin POST with 403 and allows same-origin POST and GET', async () => {
        const { requireAdminRequest } = await loadServerAuth();

        await expect(
            requireAdminRequest(
                makeRequest('POST', { origin: 'https://evil.example' }),
            ),
        ).resolves.toEqual({
            ok: false,
            status: 403,
            error: 'Cross-origin request forbidden',
        });
        expect(getUserMock).not.toHaveBeenCalled();

        await expect(
            requireAdminRequest(
                makeRequest('POST', { origin: 'https://acredia.test' }),
            ),
        ).resolves.toEqual({ ok: true, userId: 'user-1' });

        await expect(
            requireAdminRequest(
                makeRequest('GET', { origin: 'https://evil.example' }),
            ),
        ).resolves.toEqual({ ok: true, userId: 'user-1' });
    });

    it('leaves public /api/verify and widget.js routes unaffected by same-origin auth wrappers', () => {
        const verifyRoute = readFileSync(
            join(process.cwd(), 'src', 'app', 'api', 'verify', '[token]', 'route.ts'),
            'utf8',
        );
        const widgetRoute = readFileSync(
            join(process.cwd(), 'src', 'app', 'widget.js', 'route.ts'),
            'utf8',
        );

        for (const guardName of [
            'checkSameOrigin',
            'requireAuthenticatedRequest',
            'verifySession',
            'requireInstitutionRequest',
            'requireAdminRequest',
        ]) {
            expect(verifyRoute).not.toContain(guardName);
            expect(widgetRoute).not.toContain(guardName);
        }
    });
});
