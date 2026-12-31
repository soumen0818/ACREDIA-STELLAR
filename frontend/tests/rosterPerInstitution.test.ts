import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

/**
 * A roster entry is an institution's record of a student
 * (migration 20261231000000_students_unique_per_institution.sql). Email and
 * wallet are unique within an institution only, so a second institution can
 * add a student the first one already has, and is never told about the first.
 */

const WALLET = 'GBQVORZ66KUCMTGDBNPYBFQEZNL4AMLT64GC3F4ZOHWKAEYD6WDL3ZSI';

type Row = { institution_id: string; email: string; wallet_address: string | null };

// Maya is already on Uni A's roster.
const existing: Row[] = [{ institution_id: 'uni-a', email: 'maya@example.test', wallet_address: WALLET }];
const inserted: Array<Record<string, unknown>> = [];

function studentsQuery() {
    const filters: Array<(row: Row) => boolean> = [];
    const query = {
        select: () => query,
        eq: (column: keyof Row, value: unknown) => {
            filters.push((row) => row[column] === value);
            return query;
        },
        in: async (column: keyof Row, values: unknown[]) => ({
            data: existing.filter((row) => filters.every((f) => f(row)) && values.includes(row[column])),
            error: null,
        }),
        insert: (rows: Array<Record<string, unknown>>) => {
            inserted.push(...rows);
            return {
                select: async () => ({
                    data: rows.map((row, index) => ({ id: `new-${index}`, ...row })),
                    error: null,
                }),
            };
        },
    };
    return query;
}

vi.mock('../src/lib/serverAuth', () => ({
    requireAuthenticatedRequest: vi.fn(async () => ({ ok: true, userId: 'staff-b' })),
    getServiceRoleClient: vi.fn(() => ({
        from: (table: string) =>
            table === 'students' ? studentsQuery() : { insert: async () => ({ error: null }) },
    })),
}));
vi.mock('../src/lib/rateLimit', () => ({ enforceRateLimit: vi.fn(async () => null) }));
vi.mock('../src/lib/institutionMembership', () => ({
    // The caller is staff at Uni B.
    resolveInstitutionForUser: vi.fn(async () => ({ institutionId: 'uni-b', role: 'owner' })),
    canWrite: () => true,
}));

import { POST } from '../src/app/api/institution/students/route';

function addStudent(student: Record<string, unknown>) {
    return POST(
        new NextRequest('http://localhost/api/institution/students', {
            method: 'POST',
            body: JSON.stringify({ students: [student] }),
            headers: { 'content-type': 'application/json' },
        }),
    );
}

describe('roster entries are unique per institution', () => {
    it("adds a student who is already on another institution's roster", async () => {
        const res = await addStudent({ name: 'Maya Chen', email: 'maya@example.test', walletAddress: WALLET });
        const body = await res.json();

        expect(res.status).toBe(201);
        expect(body.rejected).toEqual([]);
        expect(inserted.at(-1)).toMatchObject({ institution_id: 'uni-b', email: 'maya@example.test' });
        // Nothing in the reply hints that Uni A has her.
        expect(JSON.stringify(body)).not.toContain('uni-a');
    });

    it('still refuses a duplicate within the same institution', async () => {
        existing.push({ institution_id: 'uni-b', email: 'ravi@example.test', wallet_address: null });
        const res = await addStudent({ name: 'Ravi Kumar', email: 'ravi@example.test' });
        const body = await res.json();

        expect(body.rejected).toEqual([{ email: 'ravi@example.test', error: 'This email is already on your roster.' }]);
    });
});
