import { NextRequest } from 'next/server';
import { Keypair } from '@stellar/stellar-sdk';
import { describe, expect, it, vi } from 'vitest';

/**
 * A rejected roster entry must say what to fix. The routes used to answer
 * "Invalid student payload" / "Invalid update" and hide the field message in
 * `details`, which the roster form never shows.
 */
vi.mock('../src/lib/serverAuth', () => ({
    requireAuthenticatedRequest: vi.fn(async () => ({ ok: true, userId: 'user-1' })),
    getServiceRoleClient: vi.fn(() => ({})),
}));
vi.mock('../src/lib/rateLimit', () => ({ enforceRateLimit: vi.fn(async () => null) }));
vi.mock('../src/lib/institutionMembership', () => ({
    resolveInstitutionForUser: vi.fn(async () => ({ institutionId: 'inst-1', role: 'owner' })),
    canWrite: () => true,
}));

import { POST } from '../src/app/api/institution/students/route';
import { PATCH } from '../src/app/api/institution/students/[id]/route';

function json(url: string, method: string, body: unknown) {
    return new NextRequest(url, {
        method,
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
    });
}

describe('student roster validation messages', () => {
    it('names the bad wallet address when adding a student', async () => {
        const res = await POST(
            json('http://localhost/api/institution/students', 'POST', {
                students: [{ name: 'Maya Chen', email: 'maya@uni.test', walletAddress: 'GNOTAWALLET' }],
            }),
        );
        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.error).toBe('Not a valid Stellar address');
        expect(body.details).toBeDefined();
    });

    it('names the bad email when adding a student', async () => {
        const res = await POST(
            json('http://localhost/api/institution/students', 'POST', {
                students: [{ name: 'Maya Chen', email: 'nope', walletAddress: Keypair.random().publicKey() }],
            }),
        );
        expect((await res.json()).error).toBe('Invalid email address');
    });

    it('names the bad wallet address when editing a student', async () => {
        const res = await PATCH(
            json('http://localhost/api/institution/students/x', 'PATCH', { walletAddress: 'GNOTAWALLET' }),
            { params: Promise.resolve({ id: '7c68dbb8-6f16-4bcc-a6cd-98e5eef3c12f' }) },
        );
        expect(res.status).toBe(400);
        expect((await res.json()).error).not.toBe('Invalid update');
    });
});
