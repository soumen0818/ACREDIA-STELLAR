import { createServerClient, type CookieMethodsServer } from '@supabase/ssr';
import { createClient, type User } from '@supabase/supabase-js';
import { readE2eSession, type E2eServerSession } from './e2eServerSession';
import { runtimeConfig } from './runtimeConfig';
import { hasSupabaseAuthCookie, supabaseAuthCookieOptions } from './supabaseAuthCookies';

const { url, anonKey } = runtimeConfig.supabase;

export type ServerSession =
    | { user: User; accessToken: string; role?: undefined }
    | (E2eServerSession & { accessToken: null });

/** Pass request/response adapters in Proxy. Pages and handlers use Next's cookie store. */
export async function createServerSupabaseClient(adapter?: CookieMethodsServer) {
    if (!adapter) {
        const { cookies } = await import('next/headers');
        const store = await cookies();
        adapter = {
            getAll: () => store.getAll(),
            setAll(changes) {
                try {
                    for (const { name, value, options } of changes) store.set(name, value, options);
                } catch (error) {
                    // Server Components have a read-only store. Proxy persists refreshes.
                    if (!(error instanceof Error) || !error.message.includes('Cookies can only be modified')) {
                        throw error;
                    }
                }
            },
        };
    }
    return createServerClient(url, anonKey, { cookies: adapter, cookieOptions: supabaseAuthCookieOptions });
}

export async function getServerSession(accessToken?: string): Promise<ServerSession | null> {
    if (accessToken) {
        // Existing API integrations still authenticate with explicit bearer tokens.
        const client = createClient(url, anonKey, {
            auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data, error } = await client.auth.getUser(accessToken);
        return !error && data.user ? { user: data.user, accessToken } : null;
    }

    const { cookies } = await import('next/headers');
    const store = await cookies();
    const testSession = readE2eSession(store);
    if (testSession) return { ...testSession, accessToken: null };

    if (!anonKey || !hasSupabaseAuthCookie(store.getAll(), url)) return null;
    const client = await createServerSupabaseClient();
    const { data: { session }, error: sessionError } = await client.auth.getSession();
    if (sessionError || !session) return null;

    // The cookie supplies the token. Only the Auth server supplies the identity.
    const { data, error } = await client.auth.getUser(session.access_token);
    return !error && data.user ? { user: data.user, accessToken: session.access_token } : null;
}
