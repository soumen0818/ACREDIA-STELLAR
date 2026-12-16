import { captureException } from './debug';
import { getE2eState } from './e2e';
import { sha256Hex } from './credentialDocuments';
import { api } from './client/apiClient';

const DOCUMENT_ROUTE = '/api/institution/documents';

export interface StoredCredentialDocument {
    /** Object path in the private credential-documents bucket. */
    path: string;
    /** Lowercase hex SHA-256 of the file. */
    sha256: string;
}

/**
 * Stores a credential document privately (review §3.11) and returns its path
 * and SHA-256. Token refresh and retry are handled by {@link api}.
 */
export async function uploadCredentialDocument(file: File): Promise<StoredCredentialDocument> {
    if (getE2eState()?.enabled) {
        return {
            path: `e2e/${file.name.replace(/[^a-z0-9.]+/gi, '-').toLowerCase()}`,
            sha256: await sha256Hex(new Uint8Array(await file.arrayBuffer())),
        };
    }

    try {
        // Rebuilt per attempt: a FormData body is consumed by the first fetch.
        const payload = await api.post<{ success: true; path: string; sha256: string }>(
            DOCUMENT_ROUTE,
            () => {
                const formData = new FormData();
                formData.append('file', file, file.name);
                return formData;
            },
        );

        if (!payload.path || !payload.sha256) {
            throw new Error('Document upload failed');
        }

        return { path: payload.path, sha256: payload.sha256 };
    } catch (error: unknown) {
        captureException(error, { context: 'uploadCredentialDocument' });
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`Failed to store the document: ${message}`, { cause: error });
    }
}
