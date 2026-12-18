export const supabaseAuthCookieOptions = {
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    // The browser SDK reads and writes these cookies for RLS queries and refresh.
    httpOnly: false,
} as const;

/** The project-scoped key the Supabase SDK uses by default. */
export function supabaseAuthStorageKey(url: string): string {
    return `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;
}

export function hasSupabaseAuthCookie(cookies: { name: string }[], url: string): boolean {
    if (!url) return false;
    const key = supabaseAuthStorageKey(url);
    return cookies.some(({ name }) => name === key || name.startsWith(`${key}.`));
}
