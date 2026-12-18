import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readE2eSession } from '../src/lib/e2eServerSession';
import { E2E_SESSION_COOKIE } from './fixtures/e2eSessionCookie';

vi.mock('server-only', () => ({}));

const user = {
    id: 'e2e-user',
    email: 'issuer@acredia.test',
    user_metadata: { name: 'Zoë 100% 📚' },
};

function requestCookies(header?: string) {
    return new NextRequest('https://acredia.test/dashboard', {
        headers: header ? { cookie: header } : undefined,
    }).cookies;
}

function encodeSession(session: unknown): string {
    return `${E2E_SESSION_COOKIE}=${encodeURIComponent(JSON.stringify(session))}`;
}

beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('NEXT_PUBLIC_E2E', 'true');
});

afterEach(() => vi.unstubAllEnvs());

describe('readE2eSession', () => {
    it.each(['institution', 'student', 'admin'])('reads the fixture user and %s role', (role) => {
        const session = { user, role };
        expect(readE2eSession(requestCookies(encodeSession(session)))).toEqual(session);
    });

    it('returns null when the cookie is missing', () => {
        expect(readE2eSession(requestCookies('some-other-cookie=value'))).toBeNull();
    });

    it.each([
        `${E2E_SESSION_COOKIE}=not-json`,
        `${E2E_SESSION_COOKIE}=%ZZ`,
        encodeSession(null),
        encodeSession({ user, role: 'invalid-role' }),
        encodeSession({ user: { email: user.email }, role: 'student' }),
        encodeSession({ user: { ...user, user_metadata: [] }, role: 'student' }),
    ])('returns null for malformed cookie %s', (header) => {
        expect(readE2eSession(requestCookies(header))).toBeNull();
    });

    it.each([
        { nodeEnv: 'production', flag: 'true' },
        { nodeEnv: 'development', flag: '' },
    ] as const)('ignores valid cookies outside E2E mode (%j)', ({ nodeEnv, flag }) => {
        vi.stubEnv('NODE_ENV', nodeEnv);
        vi.stubEnv('NEXT_PUBLIC_E2E', flag);
        const cookies = requestCookies(encodeSession({ user, role: 'admin' }));
        const getCookie = vi.spyOn(cookies, 'get');

        expect(readE2eSession(cookies)).toBeNull();
        expect(getCookie).not.toHaveBeenCalled();
    });
});
