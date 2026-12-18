import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { asRole, connect, expectPermissionDenied } from './db';

const institutionId = randomUUID();
const otherInstitutionId = randomUUID();
const issuerId = randomUUID();
const studentUserId = randomUUID();
const studentId = randomUUID();
const token = 'rls-credential-owned';
const otherToken = 'rls-credential-other';
const newToken = 'rls-credential-new';

let db: Client;

const insertCredential = `
    INSERT INTO public.credentials (token_id, institution_id, student_id, blockchain_hash, metadata)
    VALUES ($1, $2, $3, 'rls-issuance', '{}')
`;
const updateCredential = 'UPDATE public.credentials SET revoked = true WHERE token_id = $1';

beforeAll(async () => {
    db = await connect();
    await db.query(
        `INSERT INTO auth.users (id, email) VALUES
            ($1, 'credentials-issuer@rls.test'), ($2, 'credentials-holder@rls.test')`,
        [issuerId, studentUserId],
    );
    await db.query(
        `INSERT INTO public.institutions (id, name, email, status, verified) VALUES
            ($1, 'Credential Issuer', 'credentials-own@rls.test', 'verified', true),
            ($2, 'Other Credential Issuer', 'credentials-other@rls.test', 'verified', true)`,
        [institutionId, otherInstitutionId],
    );
    await db.query(
        `INSERT INTO public.institution_users (institution_id, auth_user_id, role, status)
         VALUES ($1, $2, 'issuer', 'active')`,
        [institutionId, issuerId],
    );
    await db.query(
        `INSERT INTO public.students (id, auth_user_id, institution_id, name, email, status)
         VALUES ($1, $2, $3, 'Credential Holder', 'credentials-holder@rls.test', 'active')`,
        [studentId, studentUserId, institutionId],
    );
    await db.query(insertCredential, [token, institutionId, studentId]);
    await db.query(insertCredential, [otherToken, otherInstitutionId, null]);
});

afterAll(async () => {
    await db?.end();
});

it('refuses an authenticated issuer INSERT into their own institution', async () => {
    await expectPermissionDenied(
        asRole(db, 'authenticated', issuerId, (c) =>
            c.query(insertCredential, [newToken, institutionId, studentId]),
        ),
    );
});

it('refuses an authenticated issuer UPDATE of a credential they can read', async () => {
    await expectPermissionDenied(
        asRole(db, 'authenticated', issuerId, (c) => c.query(updateCredential, [token])),
    );
});

it('still denies INSERT and filters out UPDATE if table grants are restored', async () => {
    const restoreGrants = async (c: Client) => {
        await c.query('GRANT INSERT, UPDATE ON public.credentials TO authenticated');
    };
    await expectPermissionDenied(
        asRole(
            db,
            'authenticated',
            issuerId,
            (c) => c.query(insertCredential, [newToken, institutionId, studentId]),
            restoreGrants,
        ),
    );
    const result = await asRole(
        db,
        'authenticated',
        issuerId,
        (c) => c.query(updateCredential, [token]),
        restoreGrants,
    );
    expect(result.rowCount).toBe(0);
});

it.each([issuerId, studentUserId])('keeps existing institution and student reads', async (userId) => {
    const { rows } = await asRole(db, 'authenticated', userId, (c) =>
        c.query(
            'SELECT token_id, revoked FROM public.credentials WHERE token_id = ANY($1)',
            [[token, otherToken]],
        ),
    );
    expect(rows).toEqual([{ token_id: token, revoked: false }]);
});

it('lets service_role upsert issuance content and record revocation', async () => {
    await asRole(db, 'service_role', null, async (c) => {
        await c.query(insertCredential, [newToken, institutionId, studentId]);
        const { rows } = await c.query(
            `INSERT INTO public.credentials (token_id, institution_id, blockchain_hash, metadata)
             VALUES ($1, $2, 'rls-issuance', '{"confirmed":true}')
             ON CONFLICT (token_id) DO UPDATE SET metadata = EXCLUDED.metadata
             RETURNING metadata, revoked`,
            [newToken, institutionId],
        );
        expect(rows).toEqual([{ metadata: { confirmed: true }, revoked: false }]);
        expect((await c.query(updateCredential, [newToken])).rowCount).toBe(1);
    });
});
