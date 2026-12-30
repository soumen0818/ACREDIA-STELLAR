import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { blocksIssue, planRosterLink, type RosterStudentSummary } from '../src/lib/issueRosterLink';

const WALLET = 'GBQVORZ66KUCMTGDBNPYBFQEZNL4AMLT64GC3F4ZOHWKAEYD6WDL3ZSI';
const OTHER_WALLET = 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7';

function student(overrides: Partial<RosterStudentSummary> = {}): RosterStudentSummary {
    return {
        id: 'student-1',
        name: 'Maya Chen',
        email: 'maya@example.test',
        walletAddress: WALLET,
        status: 'active',
        ...overrides,
    };
}

const typed = { name: 'Maya Chen', email: 'maya@example.test', wallet: WALLET };

describe('planRosterLink', () => {
    it('links to the picked student when the wallet matches their record', () => {
        const plan = planRosterLink({ ...typed, picked: student(), walletMatch: null });
        expect(plan).toEqual({ kind: 'linked', student: student() });
        expect(blocksIssue(plan)).toBe(false);
    });

    it('saves the wallet to a picked student who has none on file', () => {
        const picked = student({ walletAddress: null });
        const plan = planRosterLink({ ...typed, wallet: ` ${WALLET} `, picked, walletMatch: null });
        expect(plan).toEqual({ kind: 'save-wallet', student: picked, wallet: WALLET });
    });

    it('blocks issuing to a wallet other than the picked student\u2019s', () => {
        const plan = planRosterLink({ ...typed, wallet: OTHER_WALLET, picked: student(), walletMatch: null });
        expect(plan.kind).toBe('wallet-mismatch');
        expect(blocksIssue(plan)).toBe(true);
    });

    it('links to a roster entry found by wallet when nobody was picked', () => {
        const match = student({ id: 'student-2' });
        const plan = planRosterLink({ ...typed, picked: null, walletMatch: match });
        expect(plan).toEqual({ kind: 'linked', student: match });
    });

    it('offers to add a student who is not on the roster', () => {
        const plan = planRosterLink({
            name: '  Ravi Kumar ',
            email: ' ravi@example.test ',
            wallet: WALLET,
            picked: null,
            walletMatch: null,
        });
        expect(plan).toEqual({ kind: 'add', name: 'Ravi Kumar', email: 'ravi@example.test', wallet: WALLET });
        expect(blocksIssue(plan)).toBe(false);
    });

    it('says when a student cannot be added because there is no email', () => {
        const plan = planRosterLink({ ...typed, email: '  ', picked: null, walletMatch: null });
        expect(plan).toEqual({ kind: 'cannot-add' });
        expect(blocksIssue(plan)).toBe(false);
    });
});

describe('issue form roster step', () => {
    const source = fs.readFileSync(
        path.join(__dirname, '../src/components/institution/CredentialUploadForm.tsx'),
        'utf8',
    );

    it('settles the roster before the credential is signed', () => {
        // The confirm step links a credential to the roster entry holding its
        // wallet, so that entry must exist before issuance, not after.
        const apply = source.indexOf('await applyRosterPlan(rosterPlan)');
        const issue = source.indexOf('await issueCredential(');
        expect(apply).toBeGreaterThan(-1);
        expect(issue).toBeGreaterThan(apply);
    });

    it('cannot confirm while the plan blocks issuing', () => {
        expect(source).toContain('disabled={isSubmitting || !rosterPlan || blocksIssue(rosterPlan)}');
    });
});
