import { NextResponse } from 'next/server';
import { sanitizeAuthRedirect } from '@/lib/authFlow';
import { createServerSupabaseClient } from '@/lib/supabaseServer';

export async function GET(request: Request) {
    const { origin, searchParams } = new URL(request.url);
    const tokenHash = searchParams.get('token_hash')?.trim();
    const type = searchParams.get('type');
    const redirect = (path: string) => NextResponse.redirect(new URL(path, origin), {
        status: 303,
        headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
    });

    if (!tokenHash || (type !== 'invite' && type !== 'recovery' && type !== 'magiclink')) {
        return redirect('/auth/link-expired');
    }

    try {
        // The SSR client persists the verified session through Next's cookie store.
        const client = await createServerSupabaseClient();
        const { data, error } = await client.auth.verifyOtp({ token_hash: tokenHash, type });
        if (!error && data.session) {
            return redirect(sanitizeAuthRedirect(searchParams.get('next'), true));
        }
    } catch {
        // Never include the single-use URL or token in error output.
    }
    return redirect('/auth/link-expired');
}
