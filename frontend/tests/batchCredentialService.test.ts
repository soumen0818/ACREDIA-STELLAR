import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { CsvCredentialRow } from '../src/lib/batchCredentialImport';
import type { BatchIssueOutcome } from '../src/lib/contracts';
import { Keypair } from '@stellar/stellar-sdk';
import { createKeypairSigner } from '../src/lib/stellarSigner';

vi.mock('../src/lib/contracts', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../src/lib/contracts')>();
    return {
        ...actual,
        batchIssueCredentialOnStellar: vi.fn(),
        describeBatchRowError: vi.fn((code: number | null) => `mock-error-${code}`),
        generateCredentialHash: vi.fn().mockResolvedValue('a'.repeat(64)),
    };
});

const { mockConfirmIssuedCredentials } = vi.hoisted(() => ({
    mockConfirmIssuedCredentials: vi.fn(),
}));

vi.mock('../src/lib/confirmCredentialsClient', () => ({
    confirmIssuedCredentials: mockConfirmIssuedCredentials,
}));

const WALLET = 'GD4CT6FQBUTCG7A3X3QAYXZSZLLJYPMKJNIBD7UCTLKV7MX4XK66OIHU';

function makeRow(overrides: Partial<CsvCredentialRow> = {}): CsvCredentialRow {
    return {
        rowNumber: 1,
        studentName: 'Jane Doe',
        studentWalletAddress: WALLET,
        credentialType: 'diploma',
        degree: 'Bachelor of Science',
        issueDate: '2025-01-01',
        ...overrides,
    };
}

// A real keypair signer, not a stub: the batch path now takes a StellarSigner,
// and building one in a plain Node test is the point of ACREDIA-STELLAR#3.
const issuerKeypair = Keypair.random();

const context = {
    institutionId: 'inst-1',
    institutionName: 'Test University',
    institutionWallet: WALLET,
    issuer: createKeypairSigner(issuerKeypair),
};

describe('issueBatchCredentials', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockConfirmIssuedCredentials.mockResolvedValue(undefined);
    });

    it('issues all valid rows in one chunk and confirms them via the server endpoint', async () => {
        const { batchIssueCredentialOnStellar } = await import('../src/lib/contracts');
        const { issueBatchCredentials } = await import('../src/lib/batchCredentialService');

        const outcome: BatchIssueOutcome = {
            transactionHash: 'tx-1',
            results: [
                { index: 0, success: true, tokenId: '1', errorCode: null },
                { index: 1, success: true, tokenId: '2', errorCode: null },
            ],
        };
        vi.mocked(batchIssueCredentialOnStellar).mockResolvedValue(outcome);

        const rows = [makeRow({ rowNumber: 1 }), makeRow({ rowNumber: 2, studentName: 'John Roe' })];
        const summary = await issueBatchCredentials(rows, context);

        expect(summary.total).toBe(2);
        expect(summary.succeeded).toBe(2);
        expect(summary.failed).toBe(0);
        expect(summary.remainingRows).toEqual([]);
        expect(summary.rows.map((r) => r.tokenId)).toEqual(['1', '2']);
        expect(batchIssueCredentialOnStellar).toHaveBeenCalledTimes(1);
        // Only the hash and optional expiry go on-chain (review §3.11).
        const items = (batchIssueCredentialOnStellar as ReturnType<typeof vi.fn>).mock.calls[0][0];
        expect(items).toEqual([
            { studentAddress: WALLET, credentialHash: 'a'.repeat(64), expiresAt: null },
            { studentAddress: WALLET, credentialHash: 'a'.repeat(64), expiresAt: null },
        ]);
        expect(mockConfirmIssuedCredentials).toHaveBeenCalledTimes(1);
        expect(mockConfirmIssuedCredentials).toHaveBeenCalledWith('tx-1', [
            expect.objectContaining({ tokenId: '1', metadata: expect.any(Object) }),
            expect.objectContaining({ tokenId: '2', metadata: expect.any(Object) }),
        ]);
    });

    it('passes a row expiry to the contract as Unix seconds and confirms with the server', async () => {
        const { batchIssueCredentialOnStellar } = await import('../src/lib/contracts');
        const { issueBatchCredentials } = await import('../src/lib/batchCredentialService');

        vi.mocked(batchIssueCredentialOnStellar).mockResolvedValue({
            transactionHash: 'tx-1',
            results: [{ index: 0, success: true, tokenId: '1', errorCode: null }],
        });

        // Valid through 2099-12-31 (UTC) => expires at 2100-01-01T00:00:00Z.
        await issueBatchCredentials([makeRow({ expiresAt: '2099-12-31' })], context);

        const expiresAt = Date.UTC(2100, 0, 1) / 1000;
        const items = (batchIssueCredentialOnStellar as ReturnType<typeof vi.fn>).mock.calls[0][0];
        expect(items[0].expiresAt).toBe(expiresAt);
        expect(mockConfirmIssuedCredentials).toHaveBeenCalledWith('tx-1', [
            expect.objectContaining({ tokenId: '1' }),
        ]);
    });

    it('never calls the contract for rows that fail pre-validation', async () => {
        const { batchIssueCredentialOnStellar } = await import('../src/lib/contracts');
        const { issueBatchCredentials } = await import('../src/lib/batchCredentialService');

        vi.mocked(batchIssueCredentialOnStellar).mockResolvedValue({
            transactionHash: 'tx-1',
            results: [{ index: 0, success: true, tokenId: '1', errorCode: null }],
        });

        const rows = [
            makeRow({ rowNumber: 1, studentName: '' }), // invalid: no name
            makeRow({ rowNumber: 2 }),
        ];
        const summary = await issueBatchCredentials(rows, context);

        expect(summary.succeeded).toBe(1);
        expect(summary.failed).toBe(1);
        const failedRow = summary.rows.find((r) => r.rowNumber === 1);
        expect(failedRow?.status).toBe('failed');
        expect(failedRow?.errorMessage).toContain('Please enter student name');
        // Only the valid row should have reached the contract.
        expect(batchIssueCredentialOnStellar).toHaveBeenCalledTimes(1);
        expect((batchIssueCredentialOnStellar as ReturnType<typeof vi.fn>).mock.calls[0][0]).toHaveLength(1);
    });

    it('maps an in-chunk contract-level row failure to a descriptive error without failing the whole chunk', async () => {
        const { batchIssueCredentialOnStellar, describeBatchRowError } = await import('../src/lib/contracts');
        const { issueBatchCredentials } = await import('../src/lib/batchCredentialService');

        vi.mocked(batchIssueCredentialOnStellar).mockResolvedValue({
            transactionHash: 'tx-1',
            results: [
                { index: 0, success: true, tokenId: '1', errorCode: null },
                { index: 1, success: false, tokenId: null, errorCode: 3 },
            ],
        });

        const rows = [makeRow({ rowNumber: 1 }), makeRow({ rowNumber: 2, studentName: 'John Roe' })];
        const summary = await issueBatchCredentials(rows, context);

        expect(summary.succeeded).toBe(1);
        expect(summary.failed).toBe(1);
        const failedRow = summary.rows.find((r) => r.rowNumber === 2);
        expect(failedRow?.status).toBe('failed');
        expect(failedRow?.errorMessage).toBe('mock-error-3');
        expect(describeBatchRowError).toHaveBeenCalledWith(3);
    });

    it('stops after a whole-chunk failure and reports untried rows as remainingRows', async () => {
        const { batchIssueCredentialOnStellar } = await import('../src/lib/contracts');
        const { issueBatchCredentials } = await import('../src/lib/batchCredentialService');

        // 41 rows -> chunks of 20, 20, 1 (MAX_BATCH_CHUNK_SIZE mirrors the
        // contract's real MAX_BATCH_SIZE = 20). First chunk succeeds, second
        // chunk's call throws (e.g. signature cancelled), third chunk must
        // never be attempted.
        vi.mocked(batchIssueCredentialOnStellar)
            .mockResolvedValueOnce({
                transactionHash: 'tx-1',
                results: Array.from({ length: 20 }, (_, i) => ({
                    index: i,
                    success: true,
                    tokenId: String(i + 1),
                    errorCode: null,
                })),
            })
            .mockRejectedValueOnce(new Error('Transaction signing was canceled by the user.'));

        const rows = Array.from({ length: 41 }, (_, i) => makeRow({ rowNumber: i + 1, studentName: `Student ${i + 1}` }));
        const summary = await issueBatchCredentials(rows, context);

        expect(batchIssueCredentialOnStellar).toHaveBeenCalledTimes(2);
        expect(summary.succeeded).toBe(20);
        // total === succeeded + failed always holds: the 1 never-attempted
        // row still counts as "not succeeded" even though it's tracked
        // separately in remainingRows for retry, not as a terminal failure.
        expect(summary.failed).toBe(21);
        expect(summary.total).toBe(summary.succeeded + summary.failed);
        expect(summary.remainingRows).toHaveLength(1);
        expect(summary.remainingRows[0].rowNumber).toBe(41);
        // The 20 rows in the failed chunk are reported failed with the thrown message...
        const chunk2Row = summary.rows.find((r) => r.rowNumber === 21);
        expect(chunk2Row?.status).toBe('failed');
        expect(chunk2Row?.errorMessage).toContain('canceled');
        // ...but the untried row is NOT in `rows` at all, only in remainingRows.
        expect(summary.rows.find((r) => r.rowNumber === 41)).toBeUndefined();
    });

    it('keeps a row marked success if issuance succeeded on-chain even when server confirm fails', async () => {
        const { batchIssueCredentialOnStellar } = await import('../src/lib/contracts');
        const { issueBatchCredentials } = await import('../src/lib/batchCredentialService');

        mockConfirmIssuedCredentials.mockRejectedValueOnce(new Error('server unavailable'));
        vi.mocked(batchIssueCredentialOnStellar).mockResolvedValue({
            transactionHash: 'tx-1',
            results: [{ index: 0, success: true, tokenId: '1', errorCode: null }],
        });

        const summary = await issueBatchCredentials([makeRow()], context);

        expect(summary.succeeded).toBe(1);
        expect(summary.rows[0].status).toBe('success');
        expect(summary.rows[0].tokenId).toBe('1');
        expect(summary.rows[0].errorMessage).toContain('could not save the credential details');
        // The confirm payload is kept so the summary can retry saving without a new transaction (#380).
        expect(summary.unsaved).toEqual([
            { transactionHash: 'tx-1', credentials: [expect.objectContaining({ tokenId: '1' })] },
        ]);
    });
});

describe('retrySaveBatch', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    async function unsavedSummary() {
        const { batchIssueCredentialOnStellar } = await import('../src/lib/contracts');
        const { issueBatchCredentials } = await import('../src/lib/batchCredentialService');
        mockConfirmIssuedCredentials.mockRejectedValueOnce(new Error('server unavailable'));
        vi.mocked(batchIssueCredentialOnStellar).mockResolvedValue({
            transactionHash: 'tx-1',
            results: [{ index: 0, success: true, tokenId: '1', errorCode: null }],
        });
        return issueBatchCredentials([makeRow()], context);
    }

    it('re-sends only the confirm call and clears the row warning once saved', async () => {
        const { retrySaveBatch } = await import('../src/lib/batchCredentialService');
        const { batchIssueCredentialOnStellar } = await import('../src/lib/contracts');
        const summary = await unsavedSummary();
        mockConfirmIssuedCredentials.mockResolvedValueOnce(undefined);

        const result = await retrySaveBatch(summary);

        expect(batchIssueCredentialOnStellar).toHaveBeenCalledTimes(1);
        expect(mockConfirmIssuedCredentials).toHaveBeenLastCalledWith('tx-1', summary.unsaved[0].credentials);
        expect(result.unsaved).toEqual([]);
        expect(result.rows[0]).toMatchObject({ status: 'success', tokenId: '1', errorMessage: null });
    });

    it('keeps the chunk unsaved when the confirm call fails again', async () => {
        const { retrySaveBatch } = await import('../src/lib/batchCredentialService');
        const summary = await unsavedSummary();
        mockConfirmIssuedCredentials.mockRejectedValueOnce(new Error('still down'));

        const result = await retrySaveBatch(summary);

        expect(result.unsaved).toEqual(summary.unsaved);
        expect(result.rows[0].errorMessage).toContain('could not save the credential details');
    });
});

describe('buildBatchIssuanceReportCsv', () => {
    it('renders one CSV line per row with the expected headers', async () => {
        const { buildBatchIssuanceReportCsv } = await import('../src/lib/batchCredentialService');

        const csv = buildBatchIssuanceReportCsv({
            total: 2,
            succeeded: 1,
            failed: 1,
            remainingRows: [],
            unsaved: [],
            rows: [
                {
                    rowNumber: 1,
                    studentName: 'Jane Doe',
                    studentWalletAddress: WALLET,
                    credentialType: 'diploma',
                    degree: 'BSc',
                    status: 'success',
                    tokenId: '1',
                    transactionHash: 'tx-1',
                    errorMessage: null,
                },
                {
                    rowNumber: 2,
                    studentName: 'John, "Jr." Roe',
                    studentWalletAddress: WALLET,
                    credentialType: 'diploma',
                    degree: 'BSc',
                    status: 'failed',
                    tokenId: null,
                    transactionHash: null,
                    errorMessage: 'duplicate hash',
                },
            ],
        });

        const lines = csv.split('\n');
        expect(lines[0]).toBe(
            'row_number,student_name,student_wallet_address,credential_type,degree,status,token_id,transaction_hash,error_message',
        );
        expect(lines).toHaveLength(3);
        expect(lines[1]).toContain('"success"');
        expect(lines[1]).toContain('"1"');
        // Commas and quotes inside a field must be escaped, not break columns.
        expect(lines[2]).toContain('"John, ""Jr."" Roe"');
        expect(lines[2]).toContain('""'); // null token_id/transaction_hash render as empty, not the string "null"
        expect(csv).not.toContain('null');
    });
});
