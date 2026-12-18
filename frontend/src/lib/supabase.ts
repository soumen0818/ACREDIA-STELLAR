import { createBrowserClient } from '@supabase/ssr';
import { normalizeEmail } from './authFlow';
import { getE2eState } from './e2e';
import { runtimeConfig } from './runtimeConfig';
import { supabaseAuthCookieOptions, supabaseAuthStorageKey } from './supabaseAuthCookies';

const supabaseUrl = runtimeConfig.supabase.url;
const supabaseAnonKey = runtimeConfig.supabase.anonKey;

import { debugWarn } from './debug';

if (!supabaseUrl || !supabaseAnonKey) {
    if (!runtimeConfig.isProduction) {
        debugWarn('⚠️ Missing Supabase environment variables');
    }
}

const browserSupabaseUrl = supabaseUrl || 'https://placeholder.supabase.co';

export const supabase = createBrowserClient(
    browserSupabaseUrl,
    supabaseAnonKey || 'placeholder',
    { cookieOptions: supabaseAuthCookieOptions },
);

function clearLegacyAuthStorage() {
    if (typeof window === 'undefined') return;
    try {
        const key = supabaseAuthStorageKey(browserSupabaseUrl);
        for (const suffix of ['', '-user', '-code-verifier']) {
            window.localStorage.removeItem(key + suffix);
        }
    } catch {
        // Some browser contexts restrict access to localStorage.
    }
}

clearLegacyAuthStorage();

let emailLinkSession: ReturnType<typeof supabase.auth.setSession> | undefined;

function acceptEmailLinkSession() {
    if (typeof window === 'undefined') return;
    const { pathname, hash, search } = window.location;
    if (!['/auth/accept-invite', '/auth/reset-password', '/auth/login'].includes(pathname)) return;
    if (emailLinkSession) return emailLinkSession;

    // Admin-issued links and pre-migration recovery links can carry implicit
    // tokens. New browser-initiated recovery links use the SDK's PKCE flow.
    const params = new URLSearchParams(hash.slice(1));
    const access_token = params.get('access_token');
    const refresh_token = params.get('refresh_token');
    if (!access_token || !refresh_token) return;

    window.history.replaceState(window.history.state, '', pathname + search);
    emailLinkSession = supabase.auth.setSession({ access_token, refresh_token }).finally(() => {
        emailLinkSession = undefined;
    });
    return emailLinkSession;
}

function isInvalidRefreshTokenError(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
        return false;
    }

    if ('code' in error && (error.code === 'refresh_token_not_found' || error.code === 'refresh_token_already_used')) {
        return true;
    }
    const message = 'message' in error ? String(error.message || '') : '';
    return message.includes('Invalid Refresh Token') || message.includes('Refresh Token Not Found');
}

async function clearLocalAuthSession() {
    try {
        await supabase.auth.signOut({ scope: 'local' });
    } catch {
        // Ignore cleanup failures; the local session state is already invalid.
    }
}

function shouldRefreshSession(expiresAt?: number): boolean {
    if (!expiresAt) {
        return false;
    }

    // Refresh shortly before expiry so API routes do not receive a stale token.
    return expiresAt * 1000 - Date.now() < 60 * 1000;
}

export async function safeGetSession() {
    const e2eState = getE2eState();
    if (e2eState?.enabled && e2eState.session) {
        return { data: { session: e2eState.session }, error: null };
    }

    try {
        const linkSession = await acceptEmailLinkSession();
        if (linkSession) return linkSession;

        const { data, error } = await supabase.auth.getSession();

        if (error && isInvalidRefreshTokenError(error)) {
            await clearLocalAuthSession();
            return { data: { session: null }, error: null };
        }

        if (data.session && shouldRefreshSession(data.session.expires_at)) {
            const refreshed = await supabase.auth.refreshSession();

            if (refreshed.error && isInvalidRefreshTokenError(refreshed.error)) {
                await clearLocalAuthSession();
                return { data: { session: null }, error: null };
            }

            return refreshed;
        }

        return { data, error };
    } catch (error) {
        if (isInvalidRefreshTokenError(error)) {
            await clearLocalAuthSession();
            return { data: { session: null }, error: null };
        }

        throw error;
    }
}

// Direct exports for easier imports
//
// There is no `signUp` here by design. Acredia is closed and delegated
// (Issue #239): admins provision institutions, institutions provision
// students. No client path may create an account, so the only way in is a
// provisioner-issued invite.

export async function signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizeEmail(email),
        password,
    });
    return { data, error };
}

export async function requestPasswordReset(email: string, redirectTo?: string) {
    const { data, error } = await supabase.auth.resetPasswordForEmail(
        normalizeEmail(email),
        redirectTo ? { redirectTo } : undefined
    );
    return { data, error };
}

export async function updatePassword(password: string) {
    const { data, error } = await supabase.auth.updateUser({ password });
    return { data, error };
}

export async function resendVerificationEmail(email: string, emailRedirectTo?: string) {
    if (getE2eState()?.enabled) {
        return {
            data: { user: { email: normalizeEmail(email) } },
            error: null,
        };
    }

    const credentials = {
        type: 'signup' as const,
        email: normalizeEmail(email),
        ...(emailRedirectTo ? { options: { emailRedirectTo } } : {}),
    };

    const { data, error } = await supabase.auth.resend(credentials);
    return { data, error };
}

export async function signOut() {
    if (getE2eState()?.enabled) {
        const state = getE2eState();
        if (state) {
            state.session = null;
            state.walletAddress = null;
            state.role = 'unknown';
        }

        return { error: null };
    }

    try {
        const { error } = await supabase.auth.signOut();
        return { error };
    } finally {
        clearLegacyAuthStorage();
    }
}
