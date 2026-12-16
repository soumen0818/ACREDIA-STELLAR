import { api } from './client/apiClient';

/**
 * Fetches a short-lived signed URL for a credential's private document, for
 * its holder or issuing institution (review §3.11b). Others use the share link.
 */
export async function getCredentialDocumentUrl(credentialId: string): Promise<string> {
    const payload = await api.get<{ success: true; url: string }>(
        `/api/credentials/${encodeURIComponent(credentialId)}/document`,
    );
    if (typeof payload.url !== 'string') {
        throw new Error('Failed to load the document.');
    }
    return payload.url;
}
