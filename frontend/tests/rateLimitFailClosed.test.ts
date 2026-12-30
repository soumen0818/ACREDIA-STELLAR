import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

/**
 * Issue #229 makes the public verify and share routes fail closed in
 * production when no shared limiter is configured. They used to decide that
 * from the limiter *mode*, which reads 'in-memory-unconfigured' on every fresh
 * serverless instance until its first Redis round-trip, so the first request on
 * each new instance was refused even with Upstash configured.
 */
vi.mock('@/lib/serverAuth', () => ({
    getServiceRoleClient: () => ({
        from: () => ({
            select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
            insert: async () => ({ error: null }),
        }),
    }),
}));
vi.mock('@/lib/contractReads', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/contractReads')>()),
    getCredentialFromChain: vi.fn(async () => null),
}));

async function freshVerify() {
    vi.resetModules();
    const { GET } = await import('@/app/api/verify/[token]/route');
    return GET(new NextRequest('http://localhost/api/verify/123'), {
        params: Promise.resolve({ token: '123' }),
    });
}

async function freshShare() {
    vi.resetModules();
    const { GET } = await import('@/app/api/credentials/share/[shareToken]/route');
    const token = '00000000-0000-4000-8000-000000000000';
    return GET(new NextRequest(`http://localhost/api/credentials/share/${token}`), {
        params: Promise.resolve({ shareToken: token }),
    });
}

describe('public routes fail closed only when the limiter is not configured', () => {
    beforeEach(() => {
        vi.stubEnv('NODE_ENV', 'production');
        // A reachable-looking Upstash; the request itself may fail and fall back.
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify([{ result: 1 }, { result: 1 }, { result: 60 }]))));
    });
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    it('serves the first verify request on a fresh instance when Upstash is configured', async () => {
        vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://example.upstash.io');
        vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'token');
        const res = await freshVerify();
        expect(res.status).not.toBe(500);
    });

    it('serves the first share request on a fresh instance when Upstash is configured', async () => {
        vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://example.upstash.io');
        vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'token');
        const res = await freshShare();
        expect(res.status).not.toBe(500);
    });

    it('still refuses both in production when Upstash is not configured', async () => {
        vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
        vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
        expect((await freshVerify()).status).toBe(500);
        expect((await freshShare()).status).toBe(500);
    });
});
