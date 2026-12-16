import { safeGetSession, supabase } from '@/lib/supabase';

export type QueryParamValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryParamValue> | URLSearchParams;
export type ApiBody = unknown | (() => BodyInit);

export class ApiError extends Error {
    readonly status: number;
    readonly code?: string;
    readonly payload?: unknown;

    constructor(
        message: string,
        status: number,
        options?: { code?: string; payload?: unknown; cause?: unknown },
    ) {
        super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
        this.name = 'ApiError';
        this.status = status;
        this.code = options?.code;
        this.payload = options?.payload;
    }
}

export class ApiAuthError extends ApiError {
    constructor(
        message = 'Your session expired. Please sign in again.',
        options?: { code?: string; payload?: unknown; cause?: unknown },
    ) {
        super(message, 401, options);
        this.name = 'ApiAuthError';
    }
}

function buildUrl(path: string, params?: QueryParams): string {
    if (!params) {
        return path;
    }

    const searchParams =
        params instanceof URLSearchParams
            ? params
            : (() => {
                  const sp = new URLSearchParams();
                  for (const [key, value] of Object.entries(params)) {
                      if (value !== undefined && value !== null && value !== '') {
                          sp.set(key, String(value));
                      }
                  }
                  return sp;
              })();

    const query = searchParams.toString();
    if (!query) {
        return path;
    }

    return path.includes('?') ? `${path}&${query}` : `${path}?${query}`;
}

function isDirectBodyInit(value: unknown): value is BodyInit {
    if (typeof value === 'string' || value instanceof URLSearchParams) {
        return true;
    }
    if (typeof FormData !== 'undefined' && value instanceof FormData) {
        return true;
    }
    if (typeof Blob !== 'undefined' && value instanceof Blob) {
        return true;
    }
    return false;
}

function buildRequestInit(method: string, token: string, body?: ApiBody): RequestInit {
    const headers = new Headers();
    headers.set('Authorization', `Bearer ${token}`);

    const resolvedBody = typeof body === 'function' ? (body as () => BodyInit)() : body;
    let fetchBody: BodyInit | undefined;

    if (resolvedBody !== undefined) {
        if (isDirectBodyInit(resolvedBody)) {
            fetchBody = resolvedBody;
        } else {
            headers.set('Content-Type', 'application/json');
            fetchBody = JSON.stringify(resolvedBody);
        }
    }

    return {
        method,
        headers,
        ...(fetchBody !== undefined ? { body: fetchBody } : {}),
    };
}

async function readErrorPayload(response: Response): Promise<{
    error?: string;
    code?: string;
    [key: string]: unknown;
} | null> {
    try {
        const parsed = await response.json();
        return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
        return null;
    }
}

async function getAccessToken(): Promise<string> {
    let sessionResult;
    try {
        sessionResult = await safeGetSession();
    } catch (error) {
        throw new ApiAuthError('Failed to verify your session.', { cause: error });
    }

    if (sessionResult.error || !sessionResult.data.session?.access_token) {
        throw new ApiAuthError('Your session expired. Please sign in again.', {
            cause: sessionResult.error ?? undefined,
        });
    }

    return sessionResult.data.session.access_token;
}

async function fetchWithAuthRetry(
    url: string,
    method: string,
    body?: ApiBody,
): Promise<Response> {
    const token = await getAccessToken();

    let response = await fetch(url, buildRequestInit(method, token, body));

    if (response.status === 401) {
        const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
        const refreshedToken = refreshed?.session?.access_token;

        if (refreshError || !refreshedToken) {
            const payload = await readErrorPayload(response);
            throw new ApiAuthError(
                payload?.error || 'Your session expired. Please sign in again.',
                {
                    code: typeof payload?.code === 'string' ? payload.code : undefined,
                    payload,
                    cause: refreshError ?? undefined,
                },
            );
        }

        response = await fetch(url, buildRequestInit(method, refreshedToken, body));
    }

    return response;
}

async function requestJson<T>(
    method: string,
    path: string,
    options?: { params?: QueryParams; body?: ApiBody },
): Promise<T> {
    const url = buildUrl(path, options?.params);
    const response = await fetchWithAuthRetry(url, method, options?.body);

    if (response.status === 204) {
        return undefined as T;
    }

    const payload = await readErrorPayload(response);

    if (response.status === 401) {
        throw new ApiAuthError(
            payload?.error || 'Your session expired. Please sign in again.',
            {
                code: typeof payload?.code === 'string' ? payload.code : undefined,
                payload,
            },
        );
    }

    if (!response.ok || !payload?.success) {
        throw new ApiError(
            payload?.error || `Request failed (${response.status})`,
            response.status,
            {
                code: typeof payload?.code === 'string' ? payload.code : undefined,
                payload,
            },
        );
    }

    return payload as T;
}

async function requestBlob(path: string, params?: QueryParams): Promise<Blob> {
    const url = buildUrl(path, params);
    const response = await fetchWithAuthRetry(url, 'GET');

    if (!response.ok) {
        const payload = await readErrorPayload(response);
        if (response.status === 401) {
            throw new ApiAuthError(
                payload?.error || 'Your session expired. Please sign in again.',
                {
                    code: typeof payload?.code === 'string' ? payload.code : undefined,
                    payload,
                },
            );
        }
        throw new ApiError(
            payload?.error || `Request failed (${response.status})`,
            response.status,
            {
                code: typeof payload?.code === 'string' ? payload.code : undefined,
                payload,
            },
        );
    }

    return response.blob();
}

export const api = {
    get: <T>(path: string, params?: QueryParams) => requestJson<T>('GET', path, { params }),
    post: <T>(path: string, body?: ApiBody) => requestJson<T>('POST', path, { body }),
    patch: <T>(path: string, body?: ApiBody) => requestJson<T>('PATCH', path, { body }),
    delete: <T>(path: string, body?: ApiBody) => requestJson<T>('DELETE', path, { body }),
    getBlob: (path: string, params?: QueryParams) => requestBlob(path, params),
} as const;
