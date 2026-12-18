import { api } from './client/apiClient';
import type { AcrediaVerifiableCredential } from './verifiableCredential';

export interface ConfirmCredentialPayload {
    tokenId: string;
    metadata: AcrediaVerifiableCredential;
    documentPath?: string | null;
    documentSha256?: string | null;
}

/**
 * Confirms one or more issued credentials with the server after the Stellar
 * transaction finalizes, letting the server verify the on-chain event and
 * write the database row (Issue #346).
 */
export async function confirmIssuedCredentials(
    transactionHash: string,
    credentials: ConfirmCredentialPayload[],
): Promise<void> {
    await api.post('/api/institution/credentials/confirm', {
        transactionHash,
        credentials,
    });
}
