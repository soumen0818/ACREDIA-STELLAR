import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockRefreshSession } = vi.hoisted(() => ({
    mockRefreshSession: vi.fn(),
}));

vi.mock('../src/lib/supabase', () => ({
    supabase: {
        auth: {
            refreshSession: mockRefreshSession,
        },
    },
}));

import { api, ApiAuthError, ApiError } from '../src/lib/client/apiClient';

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

describe('apiClient', () => {
    const fetchMock = vi.fn<typeof fetch>();

    beforeEach(() => {
        vi.stubGlobal('fetch', fetchMock);
        fetchMock.mockReset();
        mockRefreshSession.mockReset();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('sends the session cookie instead of a bearer header, serializes query params and bodies, and handles 204 responses', async () => {
        fetchMock
            .mockResolvedValueOnce(jsonResponse({ success: true, items: ['a'] }))
            .mockResolvedValueOnce(jsonResponse({ success: true, id: '1' }))
            .mockResolvedValueOnce(jsonResponse({ success: true, updated: true }))
            .mockResolvedValueOnce(jsonResponse({ success: true }))
            .mockResolvedValueOnce(new Response(null, { status: 204 }));

        const getRes = await api.get<{ success: true; items: string[] }>('/api/items', {
            page: 2,
            search: 'test',
            empty: '',
            omitted: undefined,
        });
        expect(getRes.items).toEqual(['a']);
        expect(fetchMock).toHaveBeenNthCalledWith(
            1,
            '/api/items?page=2&search=test',
            expect.objectContaining({ method: 'GET', credentials: 'same-origin' }),
        );
        expect((fetchMock.mock.calls[0][1]?.headers as Headers).get('Authorization')).toBeNull();

        const postRes = await api.post<{ success: true; id: string }>('/api/items', {
            name: 'New item',
        });
        expect(postRes.id).toBe('1');
        expect((fetchMock.mock.calls[1][1]?.headers as Headers).get('Content-Type')).toBe(
            'application/json',
        );
        expect(fetchMock.mock.calls[1][1]?.body).toBe(JSON.stringify({ name: 'New item' }));

        const patchRes = await api.patch<{ success: true; updated: boolean }>('/api/items/1', {
            name: 'Updated',
        });
        expect(patchRes.updated).toBe(true);
        expect(fetchMock.mock.calls[2][1]?.method).toBe('PATCH');

        await api.delete('/api/items', { id: '1' });
        expect(fetchMock.mock.calls[3][1]?.method).toBe('DELETE');
        expect(fetchMock.mock.calls[3][1]?.body).toBe(JSON.stringify({ id: '1' }));

        await expect(api.post('/api/account/erase')).resolves.toBeUndefined();
    });

    it('supports FormData bodies without setting a manual Content-Type header', async () => {
        fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, path: 'doc/1.pdf' }));

        const form = new FormData();
        form.append('name', 'transcript');
        await api.post('/api/institution/documents', form);

        const headers = fetchMock.mock.calls[0][1]?.headers as Headers;
        expect(headers.get('Authorization')).toBeNull();
        expect(headers.get('Content-Type')).toBeNull();
    });

    it('supports binary downloads via getBlob', async () => {
        fetchMock.mockResolvedValueOnce(
            new Response('col1,col2\n1,2\n', {
                status: 200,
                headers: { 'Content-Type': 'text/csv' },
            }),
        );

        const blob = await api.getBlob('/api/institution/export');
        expect(await blob.text()).toBe('col1,col2\n1,2\n');
    });

    it('throws ApiError on envelope errors and non-401 HTTP failures', async () => {
        fetchMock.mockResolvedValueOnce(
            jsonResponse({ success: false, error: 'Validation failed', code: 'bad_input' }, 400),
        );

        try {
            await api.post('/api/items', { bad: true });
            expect.unreachable('Expected api.post to throw ApiError');
        } catch (err) {
            expect(err).toBeInstanceOf(ApiError);
            expect(err).not.toBeInstanceOf(ApiAuthError);
            expect(err).toMatchObject({
                status: 400,
                code: 'bad_input',
                message: 'Validation failed',
            });
        }

        fetchMock.mockResolvedValueOnce(jsonResponse({ success: false, error: 'Rejected' }, 200));

        await expect(api.get('/api/items')).rejects.toMatchObject({
            name: 'ApiError',
            status: 200,
            message: 'Rejected',
        });
    });

    it('retries once after refreshing the session on 401', async () => {
        fetchMock
            .mockResolvedValueOnce(
                jsonResponse({ success: false, error: 'Invalid or expired access token' }, 401),
            )
            .mockResolvedValueOnce(jsonResponse({ success: true, ok: true }));

        mockRefreshSession.mockResolvedValueOnce({
            data: { session: { access_token: 'token-2' } },
            error: null,
        });

        const result = await api.post<{ success: true; ok: boolean }>('/api/student/provision');
        expect(result.ok).toBe(true);
        expect(mockRefreshSession).toHaveBeenCalledTimes(1);
        expect(fetchMock).toHaveBeenCalledTimes(2);
        // The refreshed session lives in the cookie; the retry still carries no bearer header.
        expect(fetchMock.mock.calls[1][1]).toMatchObject({ credentials: 'same-origin' });
        expect((fetchMock.mock.calls[1][1]?.headers as Headers).get('Authorization')).toBeNull();
    });

    it('throws ApiAuthError if 401 persists after one retry or refresh fails', async () => {
        fetchMock
            .mockResolvedValueOnce(jsonResponse({ success: false, error: 'Expired' }, 401))
            .mockResolvedValueOnce(jsonResponse({ success: false, error: 'Still expired' }, 401));

        mockRefreshSession.mockResolvedValueOnce({
            data: { session: { access_token: 'token-2' } },
            error: null,
        });

        try {
            await api.get('/api/student/credentials');
            expect.unreachable('Expected api.get to throw ApiAuthError');
        } catch (err) {
            expect(err).toBeInstanceOf(ApiAuthError);
            expect(err).toBeInstanceOf(ApiError);
            expect(err).toMatchObject({
                status: 401,
                message: 'Still expired',
            });
        }
        expect(mockRefreshSession).toHaveBeenCalledTimes(1);
        expect(fetchMock).toHaveBeenCalledTimes(2);

        fetchMock.mockResolvedValueOnce(jsonResponse({ success: false, error: 'Expired' }, 401));
        mockRefreshSession.mockResolvedValueOnce({
            data: { session: null },
            error: new Error('Refresh failed'),
        });

        await expect(api.get('/api/student/credentials')).rejects.toBeInstanceOf(ApiAuthError);
        expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it('propagates network errors without wrapping them as ApiAuthError', async () => {
        const networkError = new TypeError('Failed to fetch');
        fetchMock.mockRejectedValueOnce(networkError);

        await expect(api.get('/api/institution/analytics')).rejects.toBe(networkError);
        expect(mockRefreshSession).not.toHaveBeenCalled();
    });

    it('replaces hand-built Authorization headers in all ten listed browser modules', () => {
        const migratedModules = [
            'src/app/auth/accept-invite/page.tsx',
            'src/app/(console)/dashboard/settings/ApiKeysManager.tsx',
            'src/components/institution/AuthorizeIssuer.tsx',
            'src/components/institution/InstitutionAnalytics.tsx',
            'src/components/institution/IssuedCredentialsList.tsx',
            'src/components/settings/AccountSettingsPanels.tsx',
            'src/components/student/StudentCredentialsList.tsx',
            'src/hooks/useInstitutionProfile.ts',
            'src/lib/credentialDocumentAccess.ts',
            'src/lib/credentialDocumentUpload.ts',
        ];

        for (const relPath of migratedModules) {
            const source = readFileSync(join(process.cwd(), relPath), 'utf8');
            expect(source, `${relPath} still contains a hand-built Authorization header`).not.toMatch(
                /['"]Authorization['"]|\bAuthorization\s*:|Bearer\s+\$\{/,
            );
            expect(source, `${relPath} should import from apiClient`).toMatch(
                /client\/apiClient/,
            );
        }
    });

    it('keeps the remaining browser fetch helpers on the session cookie', () => {
        for (const relPath of [
            'src/lib/adminApi.ts',
            'src/components/institution/StudentRoster.tsx',
            'src/hooks/useInstitutionTeam.ts',
        ]) {
            const source = readFileSync(join(process.cwd(), relPath), 'utf8');
            expect(source, `${relPath} still contains a hand-built Authorization header`).not.toMatch(
                /['"]Authorization['"]|\bAuthorization\s*:|Bearer\s+\$\{/,
            );
            expect(source, `${relPath} should send the session cookie`).toMatch(/credentials: 'same-origin'/);
        }
    });
});
