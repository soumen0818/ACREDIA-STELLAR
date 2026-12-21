import { supabase } from './supabase';
import { uploadCredentialDocument } from './credentialDocumentUpload';
import { documentEvidenceId } from './credentialDocuments';
import { confirmIssuedCredentials, type ConfirmCredentialPayload } from './confirmCredentialsClient';
import { api } from './client/apiClient';
import { expiryDateToTimestamp } from './credentialValidation';
import {
    issueCredentialOnStellar,
    generateCredentialHash,
    revokeCredentialOnStellar,
} from './contracts';
import { buildAcrediaVerifiableCredential, type AcrediaVerifiableCredential } from './verifiableCredential';
import { validateVerifiableCredential } from './schemas';
import { runtimeConfig } from './runtimeConfig';
import { debugLog, captureException, recordMetric } from './debug';
import { getE2eState, updateE2eState } from './e2e';
import type { StellarSigner } from './stellarSigner';

export interface Subject {
    id: string;
    name: string;
    marks: string;
    maxMarks: string;
    grade?: string;
}

export interface CredentialData {
    studentName: string;
    studentWallet: string;
    studentEmail?: string;
    credentialType: string;
    degree: string;
    major?: string;
    gpa?: string;
    issueDate: string;
    /** Optional `YYYY-MM-DD`; the credential is valid through this date (UTC). */
    expiresAt?: string;
    subjects?: Subject[];
    institutionId: string;
    institutionName: string;
    institutionWallet: string;
    file: File;
}

/**
 * Credential metadata is modeled as a W3C Verifiable Credential / Open
 * Badges 3.0 JSON-LD document (see verifiableCredential.ts). This alias is
 * kept so existing imports of `CredentialMetadata` from this module keep
 * working.
 */
export type CredentialMetadata = AcrediaVerifiableCredential;

export type CredentialIssueProgressStep =
    | 'store-document'
    | 'simulating'
    | 'awaiting-signature'
    | 'submitting'
    | 'confirming'
    | 'save-database';

export type CredentialIssueProgressCallback = (
    step: CredentialIssueProgressStep,
    txHash?: string,
) => void;

export type CredentialRevokeProgressStep =
    | 'simulating'
    | 'awaiting-signature'
    | 'submitting'
    | 'confirming';

export type CredentialRevokeProgressCallback = (
    step: CredentialRevokeProgressStep,
    txHash?: string,
) => void;

/**
 * The Stellar transaction succeeded but the server did not record the
 * credential. Carries everything `retrySaveCredential` needs to call only the
 * (idempotent) confirm endpoint again, without a new transaction (#380).
 */
export class CredentialSaveError extends Error {
    readonly tokenId: string;
    readonly transactionHash: string;
    readonly confirmPayload: ConfirmCredentialPayload[];

    constructor(
        issued: { tokenId: string; transactionHash: string; confirmPayload: ConfirmCredentialPayload[] },
        cause: unknown,
    ) {
        const reason = cause instanceof Error ? cause.message : String(cause);
        super(`Credential issued on Stellar but not saved in Acredia: ${reason}`, { cause });
        this.name = 'CredentialSaveError';
        this.tokenId = issued.tokenId;
        this.transactionHash = issued.transactionHash;
        this.confirmPayload = issued.confirmPayload;
    }
}

function notifyIssued(tokenId: string): void {
    void api.post('/api/notifications/trigger', { type: 'issued', tokenId })
        .catch((err) => captureException(err, { context: 'triggerIssuedEmail' }));
}

/**
 * Re-sends only the confirm request behind a CredentialSaveError. Issues no
 * new Stellar transaction; the server verifies the original one (#380).
 */
export async function retrySaveCredential(error: CredentialSaveError): Promise<void> {
    await confirmIssuedCredentials(error.transactionHash, error.confirmPayload);
    notifyIssued(error.tokenId);
}

export async function issueCredential(
    data: CredentialData,
    issuer: StellarSigner,
    onProgress?: CredentialIssueProgressCallback,
): Promise<{
    tokenId: string;
    transactionHash: string;
}> {
    const expiresAt = data.expiresAt?.trim() ? expiryDateToTimestamp(data.expiresAt.trim()) : null;
    const e2eState = getE2eState();
    if (e2eState?.enabled) {
        onProgress?.('store-document');
        const tokenId = String(e2eState.nextTokenId ?? 1);
        const transactionHash = `e2e-tx-${tokenId}`;

        updateE2eState((state) => {
            state.nextTokenId = (state.nextTokenId ?? 1) + 1;
            state.issuedCredentials ??= [];
            state.issuedCredentials.unshift({
                id: `cred-${tokenId}`,
                token_id: tokenId,
                share_token: crypto.randomUUID(),
                ipfs_hash: null,
                blockchain_hash: transactionHash,
                metadata: {
                    credentialData: {
                        studentName: data.studentName,
                        degree: data.degree,
                        major: data.major,
                        gpa: data.gpa,
                        issueDate: data.issueDate,
                        credentialType: data.credentialType,
                    },
                },
                issued_at: new Date().toISOString(),
                expires_at:
                    expiresAt === null ? null : new Date(expiresAt * 1000).toISOString(),
                revoked: false,
                issuer_wallet_address: data.institutionWallet,
                student_wallet_address: data.studentWallet,
            });
            if (state.stats) {
                state.stats.totalCredentials += 1;
                state.stats.activeCredentials += 1;
            }
        });

        onProgress?.('save-database');

        return { tokenId, transactionHash };
    }

    try {
        onProgress?.('store-document');
        debugLog('Storing the credential document privately.');
        const document = await uploadCredentialDocument(data.file);
        debugLog('Credential document stored.');

        debugLog('Generating credential metadata as a W3C VC / Open Badges 3.0 document.');
        const metadata: CredentialMetadata = buildAcrediaVerifiableCredential(
            {
                studentName: data.studentName,
                studentWallet: data.studentWallet,
                degree: data.degree,
                major: data.major,
                gpa: data.gpa,
                issueDate: data.issueDate,
                credentialType: data.credentialType,
                institutionName: data.institutionName,
                institutionWallet: data.institutionWallet,
                subjects: data.subjects,
            },
            runtimeConfig.stellar.explorerBaseUrl,
            {
                id: documentEvidenceId(document.sha256),
                description: `SHA-256 of the source document uploaded by ${data.institutionName} at issuance. The document is held privately by Acredia.`,
            },
        );
        validateVerifiableCredential(metadata);

        debugLog('Generating credential hash.');
        const credentialHash = await generateCredentialHash(metadata);
        debugLog('Credential hash generated.');

        if (!data.institutionId) {
            throw new Error('Missing institution ID. Please refresh and try again.');
        }

        debugLog('Issuing credential on Stellar network.');
        const { tokenId, transactionHash } = await issueCredentialOnStellar(
            data.studentWallet,
            credentialHash,
            expiresAt,
            issuer,
            (stage, hash) => onProgress?.(stage, hash),
        );
        debugLog(`Credential issued on Stellar. Token ID: ${tokenId}`);

        debugLog('Confirming issued credential with the server.');
        onProgress?.('save-database');
        const confirmPayload: ConfirmCredentialPayload[] = [
            { tokenId, metadata, documentPath: document.path, documentSha256: document.sha256 },
        ];
        try {
            await confirmIssuedCredentials(transactionHash, confirmPayload);
        } catch (confirmError) {
            throw new CredentialSaveError({ tokenId, transactionHash, confirmPayload }, confirmError);
        }

        debugLog('Credential saved to the database.');
        recordMetric('issuance.success', 1, {
            credentialType: data.credentialType,
            institutionId: data.institutionId,
        });

        notifyIssued(tokenId);

        return { tokenId, transactionHash };
    } catch (error) {
        recordMetric(error instanceof CredentialSaveError ? 'issuance.unsaved' : 'issuance.failure', 1, {
            credentialType: data.credentialType,
            institutionId: data.institutionId,
        });
        captureException(error, { context: 'issueCredential_service' });
        throw error;
    }
}

export async function getInstitutionCredentials(institutionId: string) {
    try {
        const { data, error } = await supabase
            .from('credentials')
            .select('*')
            .eq('institution_id', institutionId)
            .order('issued_at', { ascending: false });

        if (error) throw error;

        return data;
    } catch (error) {
        captureException(error, { context: 'getInstitutionCredentials_service' });
        throw error;
    }
}

export async function getCredentialById(credentialId: string) {
    try {
        const { data, error } = await supabase
            .from('credentials')
            .select('*')
            .eq('id', credentialId)
            .single();

        if (error) throw error;

        return data;
    } catch (error) {
        captureException(error, { context: 'getCredentialById_service' });
        throw error;
    }
}

export async function revokeCredentialById(
    credentialId: string,
    issuer: StellarSigner,
    onProgress?: CredentialRevokeProgressCallback,
): Promise<void> {
    const e2eState = getE2eState();
    if (e2eState?.enabled) {
        updateE2eState((state) => {
            const credential = state.issuedCredentials?.find((entry) => entry.id === credentialId);
            if (!credential) {
                throw new Error('Credential not found');
            }

            if (credential.revoked) {
                throw new Error('Credential is already revoked');
            }

            credential.revoked = true;
            credential.blockchain_hash = credential.blockchain_hash || `e2e-revoke-${credential.token_id}`;
            if (state.stats) {
                state.stats.activeCredentials = Math.max(0, state.stats.activeCredentials - 1);
            }
        });
        return;
    }

    try {
        const credential = await getCredentialById(credentialId);
        if (!credential) {
            throw new Error('Credential not found');
        }

        if (credential.revoked) {
            throw new Error('Credential is already revoked');
        }

        const connectedWallet = issuer.address?.toLowerCase();
        const storedIssuerWallet = credential.issuer_wallet_address?.toLowerCase();

        debugLog('Validating wallet authorization for credential revocation.');

        if (!connectedWallet) {
            throw new Error('No wallet connected. Please connect your wallet first.');
        }

        if (connectedWallet !== storedIssuerWallet) {
            throw new Error(
                `Authorization failed: You must use the same wallet that issued this credential.\n` +
                    `Expected: ${storedIssuerWallet}\n` +
                    `Connected: ${connectedWallet}`,
            );
        }

        const transactionHash = await revokeCredentialOnStellar(credential.token_id, issuer, onProgress);
        debugLog('Credential revoked on Stellar network.');
        await api.post('/api/institution/credentials/revoke', { credentialId, transactionHash });

        debugLog('Credential revocation saved to the database.');
    } catch (error) {
        captureException(error, { context: 'revokeCredentialById_service' });
        throw error;
    }
}

// ─── Paginated functions for Issue #82 ───────────────────────────────────────

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface CredentialFilters {
  search?: string;
  status?: 'active' | 'revoked' | 'all';
  dateFrom?: string;
  dateTo?: string;
}

export interface PaginatedResult {
  data: unknown[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function getInstitutionCredentialsPaginated(
  institutionId: string,
  pagination: PaginationParams,
  filters: CredentialFilters = {}
): Promise<PaginatedResult> {
  const { page, pageSize } = pagination;
  const offset = (page - 1) * pageSize;

  let query = supabase
    .from('credentials')
    .select('*', { count: 'exact' })
    .eq('institution_id', institutionId)
    .order('issued_at', { ascending: false });

  if (filters.status && filters.status !== 'all') {
    query = query.eq('revoked', filters.status === 'revoked');
  }
  if (filters.dateFrom) {
    query = query.gte('issued_at', filters.dateFrom);
  }
  if (filters.dateTo) {
    query = query.lte('issued_at', filters.dateTo + 'T23:59:59Z');
  }
  if (filters.search?.trim()) {
    const term = filters.search.trim();
    query = query.or(
      `token_id.ilike.%${term}%,` +
      `metadata->credentialData->>studentName.ilike.%${term}%,` +
      `metadata->credentialData->>degree.ilike.%${term}%,` +
      `metadata->credentialData->>credentialType.ilike.%${term}%`
    );
  }

  query = query.range(offset, offset + pageSize - 1);

  const { data, error, count } = await query;
  if (error) throw new Error(error.message ?? String(error));

  return {
    data: data ?? [],
    total: count ?? 0,
    page,
    pageSize,
    totalPages: Math.ceil((count ?? 0) / pageSize),
  };
}

export async function getStudentCredentialsPaginated(
  studentId: string,
  pagination: PaginationParams,
  filters: CredentialFilters = {}
): Promise<PaginatedResult> {
  const { page, pageSize } = pagination;
  const offset = (page - 1) * pageSize;

  let query = supabase
    .from('credentials')
    .select('*', { count: 'exact' })
    .eq('student_id', studentId)
    .order('issued_at', { ascending: false });

  if (filters.status && filters.status !== 'all') {
    query = query.eq('revoked', filters.status === 'revoked');
  }
  if (filters.dateFrom) {
    query = query.gte('issued_at', filters.dateFrom);
  }
  if (filters.dateTo) {
    query = query.lte('issued_at', filters.dateTo + 'T23:59:59Z');
  }
  if (filters.search?.trim()) {
    const term = filters.search.trim();
    query = query.or(
      `metadata->credentialData->>institutionName.ilike.%${term}%,` +
      `metadata->credentialData->>credentialType.ilike.%${term}%,` +
      `metadata->credentialData->>degree.ilike.%${term}%,` +
      `token_id.ilike.%${term}%`
    );
  }

  query = query.range(offset, offset + pageSize - 1);

  const { data, error, count } = await query;
  if (error) throw new Error(error.message ?? String(error));

  return {
    data: data ?? [],
    total: count ?? 0,
    page,
    pageSize,
    totalPages: Math.ceil((count ?? 0) / pageSize),
  };
}
