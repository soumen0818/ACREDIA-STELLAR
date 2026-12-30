import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ─── Permission boundary tests ────────────────────────────────────────────────

const {
    mockRequireAuthenticatedRequest,
    mockGetServiceRoleClient,
    mockHasServiceRoleEnv,
} = vi.hoisted(() => ({
    mockRequireAuthenticatedRequest: vi.fn(),
    mockGetServiceRoleClient: vi.fn(),
    mockHasServiceRoleEnv: vi.fn(),
}));

vi.mock('../src/lib/serverAuth', () => ({
    requireAuthenticatedRequest: mockRequireAuthenticatedRequest,
    getServiceRoleClient: mockGetServiceRoleClient,
    hasServiceRoleEnv: mockHasServiceRoleEnv,
    createUserScopedServerClient: vi.fn(),
}));

import { GET } from '../src/app/api/student/credentials/route';

function makeRequest(userId: string, params: Record<string, string> = {}): NextRequest {
    const url = new URL('http://localhost:3000/api/student/credentials');
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
    return new NextRequest(url.toString(), {
        headers: { Authorization: 'Bearer test-token' },
    });
}

describe('student credentials API — permission boundaries', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockHasServiceRoleEnv.mockReturnValue(true);
    });

    it('returns 401 when request is not authenticated', async () => {
        mockRequireAuthenticatedRequest.mockResolvedValue({
            ok: false,
            error: 'Invalid or expired access token',
            status: 401,
        });

        const response = await GET(makeRequest(''));
        const payload  = await response.json();

        expect(response.status).toBe(401);
        expect(payload.success).toBe(false);
    });

    it('only returns credentials belonging to the authenticated student', async () => {
        const STUDENT_ROW = { id: 'student-111', wallet_address: null };
        const CREDENTIALS = [{ id: 'cred-1', student_id: 'student-111' }];

        mockRequireAuthenticatedRequest.mockResolvedValue({
            ok: true,
            userId: 'auth-user-abc',
        });

        const mockRange = vi.fn().mockResolvedValue({
            data: CREDENTIALS,
            count: 1,
            error: null,
        });

        const mockStudentChain = {
            select: vi.fn().mockReturnThis(),
            eq:     vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: STUDENT_ROW, error: null }),
        };

        const mockCredChain = {
            select: vi.fn().mockReturnThis(),
            eq:     vi.fn().mockReturnThis(),
            order:  vi.fn().mockReturnThis(),
            range:  mockRange,
        };

        mockGetServiceRoleClient.mockReturnValue({
            from: vi.fn((table: string) =>
                table === 'students' ? mockStudentChain : mockCredChain
            ),
        });

        const response = await GET(makeRequest('auth-user-abc'));
        const payload  = await response.json();

        expect(response.status).toBe(200);
        expect(payload.success).toBe(true);

        // Credentials query must be scoped to the resolved student id,
        // not any id supplied by the caller
        const eqCalls = mockCredChain.eq.mock.calls;
        const studentIdCall = eqCalls.find((c: unknown[]) => c[0] === 'student_id');
        expect(studentIdCall).toBeDefined();
        if (studentIdCall) {
            expect(studentIdCall[1]).toBe('student-111');
        }
    });

    it('returns empty result for authenticated user with no student row', async () => {
        mockRequireAuthenticatedRequest.mockResolvedValue({
            ok: true,
            userId: 'auth-user-xyz',
        });

        mockGetServiceRoleClient.mockReturnValue({
            from: vi.fn(() => ({
                select: vi.fn().mockReturnThis(),
                eq:     vi.fn().mockReturnThis(),
                maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
                auth: { admin: { getUserById: vi.fn().mockResolvedValue({ data: { user: null } }) } },
            })),
            auth: {
                admin: {
                    getUserById: vi.fn().mockResolvedValue({ data: { user: null } }),
                },
            },
        });

        const response = await GET(makeRequest('auth-user-xyz'));
        const payload  = await response.json();

        expect(response.status).toBe(200);
        expect(payload.success).toBe(true);
        expect(payload.credentials).toEqual([]);
        expect(payload.total).toBe(0);
    });
});