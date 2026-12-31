import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// Hoist mock functions
const {
    mockRequireAuthenticatedRequest,
    mockGetServiceRoleClient,
} = vi.hoisted(() => ({
    mockRequireAuthenticatedRequest: vi.fn(),
    mockGetServiceRoleClient: vi.fn(),
}));

vi.mock('../src/lib/serverAuth', () => ({
    requireAuthenticatedRequest: mockRequireAuthenticatedRequest,
    getServiceRoleClient: mockGetServiceRoleClient,
    hasServiceRoleEnv: vi.fn().mockReturnValue(true),
    createUserScopedServerClient: vi.fn(),
}));

import { POST as provisionPOST } from '../src/app/api/student/provision/route';
import { GET as credentialsGET } from '../src/app/api/student/credentials/route';

function makeRequest(urlStr: string, method: string = 'POST'): NextRequest {
    return new NextRequest(urlStr, {
        method,
        headers: { Authorization: 'Bearer test-token' },
    });
}

type StudentRow = {
    id: string;
    email: string;
    auth_user_id: string | null;
    wallet_address: string | null;
    institution_id: string | null;
};

/**
 * An in-memory `students` table: select().eq(column, value) resolves the
 * matching rows; update(patch).eq('id', …).is('auth_user_id', null) applies the
 * patch only while the row is still unclaimed, like the real conditional update.
 */
function studentsTable(rows: StudentRow[]) {
    const update = vi.fn((patch: Partial<StudentRow>) => {
        const filters: Array<(row: StudentRow) => boolean> = [];
        const builder = {
            eq: (column: keyof StudentRow, value: unknown) => {
                filters.push((row) => row[column] === value);
                return builder;
            },
            is: (column: keyof StudentRow, value: null) => {
                filters.push((row) => row[column] === value);
                return builder;
            },
            then: (resolve: (value: { error: null }) => unknown) => {
                rows.filter((row) => filters.every((f) => f(row))).forEach((row) => Object.assign(row, patch));
                return Promise.resolve({ error: null }).then(resolve);
            },
        };
        return builder;
    });
    const insert = vi.fn();
    const from = vi.fn((table: string) => {
        if (table !== 'students') throw new Error(`Unexpected table: ${table}`);
        return {
            select: () => ({
                eq: async (column: keyof StudentRow, value: unknown) => ({
                    data: rows.filter((row) => row[column] === value).map((row) => ({ ...row })),
                    error: null,
                }),
            }),
            update,
            insert,
        };
    });
    return { from, update, insert, rows };
}

function verifiedUser(id: string, email: string) {
    return vi.fn().mockResolvedValue({
        data: { user: { id, email, email_confirmed_at: '2026-06-29T12:00:00Z', user_metadata: {} } },
        error: null,
    });
}

function provisionAs(userId: string, email: string, rows: StudentRow[]) {
    mockRequireAuthenticatedRequest.mockResolvedValue({ ok: true, userId });
    const table = studentsTable(rows);
    mockGetServiceRoleClient.mockReturnValue({
        auth: { admin: { getUserById: verifiedUser(userId, email) } },
        from: table.from,
    });
    return table;
}

describe('Student Identity & Provisioning Security Tests', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('returns 401 Unauthorized for unauthenticated provisioning requests', async () => {
        mockRequireAuthenticatedRequest.mockResolvedValue({
            ok: false,
            error: 'Unauthorized',
            status: 401,
        });

        const req = makeRequest('http://localhost/api/student/provision');
        const res = await provisionPOST(req);
        const payload = await res.json();

        expect(res.status).toBe(401);
        expect(payload.success).toBe(false);
    });

    it('returns 403 Forbidden when email is not confirmed', async () => {
        mockRequireAuthenticatedRequest.mockResolvedValue({
            ok: true,
            userId: 'unverified-auth-id',
        });

        const mockGetUserById = vi.fn().mockResolvedValue({
            data: {
                user: {
                    id: 'unverified-auth-id',
                    email: 'unverified@example.com',
                    email_confirmed_at: null, // NOT verified
                    user_metadata: { name: 'Unverified' }
                }
            },
            error: null
        });

        mockGetServiceRoleClient.mockReturnValue({
            auth: {
                admin: {
                    getUserById: mockGetUserById
                }
            }
        });

        const req = makeRequest('http://localhost/api/student/provision');
        const res = await provisionPOST(req);
        const payload = await res.json();

        expect(res.status).toBe(403);
        expect(payload.success).toBe(false);
        expect(payload.error).toContain('Email verification is required');
    });

    it('returns 409 Conflict when the student record is already linked to another auth_user_id', async () => {
        const table = provisionAs('attacker-auth-id', 'victim@example.com', [
            {
                id: 'student-victim-id',
                email: 'victim@example.com',
                auth_user_id: 'victim-auth-id',
                wallet_address: 'GVictimWallet',
                institution_id: 'inst-a',
            },
        ]);

        const res = await provisionPOST(makeRequest('http://localhost/api/student/provision'));
        const payload = await res.json();

        expect(res.status).toBe(409);
        expect(payload.success).toBe(false);
        expect(payload.error).toContain('already linked to another student account');
        expect(table.rows[0].auth_user_id).toBe('victim-auth-id');
    });

    it('successfully links/adopts an unlinked student record if user email is verified', async () => {
        const table = provisionAs('new-auth-id', 'student@example.com', [
            {
                id: 'pre-created-student-id',
                email: 'student@example.com',
                auth_user_id: null,
                wallet_address: null,
                institution_id: 'inst-a',
            },
        ]);

        const res = await provisionPOST(makeRequest('http://localhost/api/student/provision'));
        const payload = await res.json();

        expect(res.status).toBe(200);
        expect(payload.success).toBe(true);
        expect(payload.student.auth_user_id).toBe('new-auth-id');
        expect(table.update).toHaveBeenCalledWith({ auth_user_id: 'new-auth-id' });
    });

    it('links an account to its roster entries at every institution', async () => {
        const table = provisionAs('maya-auth-id', 'maya@example.com', [
            { id: 'at-a', email: 'maya@example.com', auth_user_id: 'maya-auth-id', wallet_address: null, institution_id: 'inst-a' },
            { id: 'at-b', email: 'maya@example.com', auth_user_id: null, wallet_address: null, institution_id: 'inst-b' },
        ]);

        const res = await provisionPOST(makeRequest('http://localhost/api/student/provision'));
        const payload = await res.json();

        expect(res.status).toBe(200);
        expect(payload.students.map((row: StudentRow) => row.id).sort()).toEqual(['at-a', 'at-b']);
        expect(table.rows.every((row) => row.auth_user_id === 'maya-auth-id')).toBe(true);
    });

    it('links its own entries but never one another account holds', async () => {
        const table = provisionAs('maya-auth-id', 'maya@example.com', [
            { id: 'theirs', email: 'maya@example.com', auth_user_id: 'other-auth-id', wallet_address: null, institution_id: 'inst-a' },
            { id: 'mine', email: 'maya@example.com', auth_user_id: null, wallet_address: null, institution_id: 'inst-b' },
        ]);

        const res = await provisionPOST(makeRequest('http://localhost/api/student/provision'));

        expect(res.status).toBe(200);
        expect(table.rows.find((row) => row.id === 'theirs')?.auth_user_id).toBe('other-auth-id');
        expect(table.rows.find((row) => row.id === 'mine')?.auth_user_id).toBe('maya-auth-id');
    });

    it('never creates a student record: self-registration was removed (Issue #239)', async () => {
        const table = provisionAs('brand-new-id', 'brandnew@example.com', []);

        const res = await provisionPOST(makeRequest('http://localhost/api/student/provision'));
        const payload = await res.json();

        // A student record is created by their institution (Issue #241) or by
        // a wallet claim (Issue #243) — never by the account holder asking.
        expect(res.status).toBe(404);
        expect(payload.success).toBe(false);
        expect(table.insert).not.toHaveBeenCalled();
        // The response points at the route that can actually help them.
        expect(payload.claimUrl).toBe('/claim');
    });

    it('returns empty credentials list when student profile is missing', async () => {
        mockRequireAuthenticatedRequest.mockResolvedValue({
            ok: true,
            userId: 'no-student-id',
        });

        const mockFrom = vi.fn((table: string) => {
            if (table === 'students') {
                return {
                    select: vi.fn().mockReturnThis(),
                    eq: vi.fn().mockResolvedValue({ data: [], error: null }),
                };
            }
            throw new Error(`Unexpected table: ${table}`);
        });

        mockGetServiceRoleClient.mockReturnValue({
            from: mockFrom
        });

        const req = makeRequest('http://localhost/api/student/credentials', 'GET');
        const res = await credentialsGET(req);
        const payload = await res.json();

        expect(res.status).toBe(200);
        expect(payload.success).toBe(true);
        expect(payload.credentials).toEqual([]);
        expect(payload.total).toBe(0);
    });
});
