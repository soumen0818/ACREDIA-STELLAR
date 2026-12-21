import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { createKeypairSigner } from '../src/lib/stellarSigner';
import type { CredentialData } from '../src/lib/credentialService';

const { mockConfirm, mockIssueOnStellar, mockApiPost } = vi.hoisted(() => ({
    mockConfirm: vi.fn(),
    mockIssueOnStellar: vi.fn(),
    mockApiPost: vi.fn(),
}));

// credentialService imports the browser Supabase client at module load.
vi.mock('../src/lib/supabase', () => ({ supabase: {} }));
vi.mock('../src/lib/client/apiClient', () => ({ api: { post: mockApiPost } }));
vi.mock('../src/lib/credentialDocumentUpload', () => ({
    uploadCredentialDocument: vi.fn().mockResolvedValue({ path: 'docs/1.pdf', sha256: 'b'.repeat(64) }),
}));
vi.mock('../src/lib/confirmCredentialsClient', () => ({ confirmIssuedCredentials: mockConfirm }));
vi.mock('../src/lib/contracts', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../src/lib/contracts')>()),
    issueCredentialOnStellar: mockIssueOnStellar,
    generateCredentialHash: vi.fn().mockResolvedValue('a'.repeat(64)),
}));

const WALLET = 'GD4CT6FQBUTCG7A3X3QAYXZSZLLJYPMKJNIBD7UCTLKV7MX4XK66OIHU';

function makeData(overrides: Partial<CredentialData> = {}): CredentialData {
    return {
        studentName: 'Jane Doe',
        studentWallet: WALLET,
        degree: 'Bachelor of Science',
        major: 'Physics',
        gpa: '3.9',
        issueDate: '2025-01-01',
        credentialType: 'diploma',
        institutionId: 'inst-1',
        institutionName: 'Test University',
        institutionWallet: WALLET,
        subjects: [],
        file: new File(['pdf'], 'diploma.pdf', { type: 'application/pdf' }),
        ...overrides,
    };
}

const issuer = createKeypairSigner(Keypair.random());

describe('issueCredential', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockApiPost.mockResolvedValue({ success: true });
        mockIssueOnStellar.mockResolvedValue({ tokenId: '7', transactionHash: 'tx-7' });
        mockConfirm.mockResolvedValue(undefined);
    });

    it('throws a CredentialSaveError carrying the issued token when the confirm call fails', async () => {
        const { issueCredential, CredentialSaveError } = await import('../src/lib/credentialService');
        mockConfirm.mockRejectedValueOnce(new Error('server unavailable'));

        const error = await issueCredential(makeData(), issuer).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(CredentialSaveError);
        const saveError = error as InstanceType<typeof CredentialSaveError>;
        expect(saveError.tokenId).toBe('7');
        expect(saveError.transactionHash).toBe('tx-7');
        expect(saveError.confirmPayload).toEqual([
            expect.objectContaining({ tokenId: '7', documentPath: 'docs/1.pdf', documentSha256: 'b'.repeat(64) }),
        ]);
        expect(saveError.message).toContain('issued on Stellar but not saved');
        // No issued-notification fires until the row exists.
        expect(mockApiPost).not.toHaveBeenCalled();
    });

    it('throws a plain error when the failure happens before the transaction', async () => {
        const { issueCredential, CredentialSaveError } = await import('../src/lib/credentialService');

        const error = await issueCredential(makeData({ institutionId: '' }), issuer).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(Error);
        expect(error).not.toBeInstanceOf(CredentialSaveError);
        expect((error as Error).message).toContain('Missing institution ID');
        expect(mockIssueOnStellar).not.toHaveBeenCalled();
        expect(mockConfirm).not.toHaveBeenCalled();
    });
});

describe('retrySaveCredential', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockApiPost.mockResolvedValue({ success: true });
        mockIssueOnStellar.mockResolvedValue({ tokenId: '7', transactionHash: 'tx-7' });
    });

    it('re-sends only the confirm call, never a new transaction', async () => {
        const { issueCredential, retrySaveCredential, CredentialSaveError } = await import(
            '../src/lib/credentialService'
        );
        mockConfirm.mockRejectedValueOnce(new Error('server unavailable'));
        const error = await issueCredential(makeData(), issuer).catch((e: unknown) => e);
        if (!(error instanceof CredentialSaveError)) throw new Error('expected CredentialSaveError');
        mockConfirm.mockResolvedValueOnce(undefined);

        await retrySaveCredential(error);

        expect(mockIssueOnStellar).toHaveBeenCalledTimes(1);
        expect(mockConfirm).toHaveBeenCalledTimes(2);
        expect(mockConfirm).toHaveBeenLastCalledWith('tx-7', error.confirmPayload);
        expect(mockApiPost).toHaveBeenCalledWith('/api/notifications/trigger', { type: 'issued', tokenId: '7' });
    });

    it('propagates the error when the confirm call fails again', async () => {
        const { retrySaveCredential, CredentialSaveError } = await import('../src/lib/credentialService');
        const error = new CredentialSaveError(
            { tokenId: '7', transactionHash: 'tx-7', confirmPayload: [] },
            new Error('first failure'),
        );
        mockConfirm.mockRejectedValueOnce(new Error('still down'));

        await expect(retrySaveCredential(error)).rejects.toThrow('still down');
        expect(mockApiPost).not.toHaveBeenCalled();
    });
});
