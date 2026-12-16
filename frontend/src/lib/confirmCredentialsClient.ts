import { safeGetSession } from './supabase';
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
    const {
        data: { session },
        error: sessionError,
    } = await safeGetSession();

    if (sessionError || !session?.access_token) {
        throw new Error('Your session expired. Please sign in again.');
    }

    const response = await fetch('/api/institution/credentials/confirm', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ transactionHash, credentials }),
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.success) {
        throw new Error(payload?.error || 'Failed to confirm issued credential on the server.');
    }
}
