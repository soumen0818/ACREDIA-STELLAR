import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeSupabase, fakeId, type Tables } from './helpers/fakeSupabase';

/**
 * POST /api/auth/accept-invite — per-membership acceptance (Issue #307).
 *
 * Before, acceptance was keyed on the institution's single
 * `invite_accepted_at`: once the POC had accepted, a second member's
 * acceptance returned "already accepted" without activating them, so they
 * could never act.
 */

const { mockRequireAuthenticatedRequest, mockGetServiceRoleClient } = vi.hoisted(() => ({
    mockRequireAuthenticatedRequest: vi.fn(),
    mockGetServiceRoleClient: vi.fn(),
}));

vi.mock('../src/lib/serverAuth', () => ({
    requireAuthenticatedRequest: mockRequireAuthenticatedRequest,
    getServiceRoleClient: mockGetServiceRoleClient,
}));

vi.mock('../src/lib/rateLimit', () => ({ enforceRateLimit: vi.fn(async () => null) }));

import { POST } from '../src/app/api/auth/accept-invite/route';

const INST = 'aaaaaaaa-0000-4000-8000-000000000001';
let tables: Tables;

function signIn(userId: string) {
    mockRequireAuthenticatedRequest.mockResolvedValue({
        ok: true,
        userId,
        user: { id: userId, email: `${userId}@uni.test` },
    });
}

const call = () =>
    POST(new NextRequest('https://acredia.test/api/auth/accept-invite', { method: 'POST', headers: { Authorization: 'Bearer t' } }));

const future = () => new Date(Date.now() + 86_400_000).toISOString();
const past = () => new Date(Date.now() - 86_400_000).toISOString();

beforeEach(() => {
    vi.clearAllMocks();
    tables = {
        institutions: [{ id: INST, name: 'University of Test', invite_accepted_at: '2026-09-01T00:00:00Z', auth_user_id: 'poc' }],
        institution_users: [
            { id: fakeId(), institution_id: INST, auth_user_id: 'poc', role: 'owner', status: 'active' },
        ],
        admin_audit_logs: [],
    };
    mockGetServiceRoleClient.mockReturnValue(createFakeSupabase(tables).client);
});

describe('POST /api/auth/accept-invite', () => {
    it("activates a second member even though the POC's invite was accepted long ago", async () => {
        const memberRow = { id: fakeId(), institution_id: INST, auth_user_id: 'second', role: 'issuer', status: 'invited', invite_expires_at: future() };
        tables.institution_users.push(memberRow);
        signIn('second');

        const response = await call();
        const body = await response.json();

        expect(response.status).toBe(200);
        expect(body).toMatchObject({ success: true, alreadyAccepted: false, role: 'issuer', institution: { id: INST, name: 'University of Test' } });
        expect(memberRow).toMatchObject({ status: 'active' });
        expect(memberRow).toHaveProperty('accepted_at');
        expect(tables.admin_audit_logs[0]).toMatchObject({
            action: 'accept_invite',
            new_poc_id: 'second',
            details: expect.objectContaining({ role: 'issuer' }),
        });
        // The institution's own onboarding record is left as it was.
        expect(tables.institutions[0].invite_accepted_at).toBe('2026-09-01T00:00:00Z');
    });

    it("completes the institution's onboarding when its first owner accepts", async () => {
        tables.institutions[0].invite_accepted_at = null;
        tables.institution_users[0].status = 'invited';
        tables.institution_users[0].invite_expires_at = future();
        signIn('poc');

        const response = await call();

        expect(response.status).toBe(200);
        expect(await response.json()).toMatchObject({ role: 'owner' });
        expect(tables.institutions[0].invite_accepted_at).toEqual(expect.any(String));
        expect(tables.institution_users[0].status).toBe('active');
    });

    it('refuses an expired invitation and leaves the membership pending', async () => {
        const memberRow = { id: fakeId(), institution_id: INST, auth_user_id: 'late', role: 'owner', status: 'invited', invite_expires_at: past() };
        tables.institution_users.push(memberRow);
        signIn('late');

        const response = await call();

        expect(response.status).toBe(410);
        expect(await response.json()).toMatchObject({ code: 'invite_expired' });
        expect(memberRow.status).toBe('invited');
    });

    it('does not let a removed member reopen access with an old link', async () => {
        tables.institution_users.push({ id: fakeId(), institution_id: INST, auth_user_id: 'gone', role: 'issuer', status: 'deactivated' });
        // Even if the legacy single-login column still names them.
        tables.institutions[0].auth_user_id = 'gone';
        signIn('gone');

        const response = await call();

        expect(response.status).toBe(403);
        expect(await response.json()).toMatchObject({ code: 'membership_removed' });
    });

    it('treats a repeat call by an active member as already accepted', async () => {
        signIn('poc');
        const response = await call();
        expect(await response.json()).toMatchObject({ success: true, alreadyAccepted: true, role: 'owner' });
    });

    it('no longer admits a user through the dropped institutions.auth_user_id column (#308)', async () => {
        // Formerly the "legacy POC" path: no membership row at all. Membership
        // is now the only way in, so this is a 404 and nothing is written.
        tables.institution_users = [];
        tables.institutions[0].invite_accepted_at = null;
        mockGetServiceRoleClient.mockReturnValue(createFakeSupabase(tables).client);
        signIn('poc');

        const response = await call();

        expect(response.status).toBe(404);
        expect(tables.institutions[0].invite_accepted_at).toBeNull();
    });

    it('404s for an account with no institution at all', async () => {
        signIn('nobody');
        expect((await call()).status).toBe(404);
    });

    describe('students invited from a roster', () => {
        // Student invites land on the same acceptance page. Before, the route
        // only knew institution members, so every student got "No institution
        // is linked to this account" and their roster entry stayed "invited".
        const studentRow = (over: Record<string, unknown> = {}) => ({
            id: fakeId(),
            institution_id: INST,
            auth_user_id: 'maya',
            status: 'invited',
            invite_expires_at: future(),
            invite_accepted_at: null,
            ...over,
        });

        it('activates the roster entry and answers as a student', async () => {
            const row = studentRow();
            tables.students = [row];
            signIn('maya');

            const response = await call();

            expect(response.status).toBe(200);
            expect(await response.json()).toMatchObject({
                success: true,
                alreadyAccepted: false,
                role: 'student',
                institution: { id: INST, name: 'University of Test' },
            });
            expect(row.status).toBe('active');
            expect(row.invite_accepted_at).toEqual(expect.any(String));
        });

        it('treats a repeat call as already accepted', async () => {
            tables.students = [studentRow({ status: 'active' })];
            signIn('maya');
            expect(await (await call()).json()).toMatchObject({ alreadyAccepted: true, role: 'student' });
        });

        it('refuses an expired student invite and leaves it pending', async () => {
            const row = studentRow({ invite_expires_at: past() });
            tables.students = [row];
            signIn('maya');

            const response = await call();

            expect(response.status).toBe(410);
            expect(row.status).toBe('invited');
        });

        it('does not reactivate a deactivated student', async () => {
            const row = studentRow({ status: 'deactivated' });
            tables.students = [row];
            signIn('maya');

            expect((await call()).status).toBe(403);
            expect(row.status).toBe('deactivated');
        });

        it('leaves institution members on the institution path', async () => {
            tables.students = [studentRow({ auth_user_id: 'poc' })];
            signIn('poc');
            expect(await (await call()).json()).toMatchObject({ role: 'owner' });
        });
    });
});
