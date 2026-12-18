import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { buildCspString } from './lib/securityHeaders';
import type { SetAllCookies } from '@supabase/ssr';
import { captureException } from './lib/debug';
import { runtimeConfig } from './lib/runtimeConfig';
import { hasSupabaseAuthCookie } from './lib/supabaseAuthCookies';

function needsSessionRefresh(pathname: string, hasBearer: boolean): boolean {
    if (/^\/(dashboard|admin)(\/|$)/.test(pathname)) return true;
    return !hasBearer && (
        /^\/api\/(account|admin|institution|student)(\/|$)/.test(pathname) ||
        /^\/api\/credentials\/[^/]+\/document$/.test(pathname) ||
        pathname === '/api/auth/accept-invite' ||
        pathname === '/api/notifications/trigger'
    );
}

/**
 * Runs before every page and API request (Next.js 16 `proxy`, formerly
 * `middleware`; Node.js runtime).
 *
 * Every page is rendered per request so that it can carry this nonce: static
 * pages cannot, and Next.js emits inline scripts on every page that the
 * policy allows only through it. See docs/decisions/0007-csp-nonce-on-every-page.md.
 */
export async function proxy(request: NextRequest) {
    const requestId = crypto.randomUUID();

    // Per-request nonce for the Content-Security-Policy script-src directive.
    // Generated here (not in next.config.ts headers(), which is static/build-time)
    // so every response gets a fresh, unguessable nonce. See src/lib/securityHeaders.ts.
    const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
    const csp = buildCspString(nonce, process.env.NODE_ENV === 'production');

    // Attach request ID + nonce to request headers so Server Components can
    // read them via `headers()` (e.g. to add `nonce={nonce}` to a manual <script>).
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-request-id', requestId);
    requestHeaders.set('x-nonce', nonce);
    requestHeaders.set('Content-Security-Policy', csp);

    const cookieChanges: Parameters<SetAllCookies>[0] = [];
    const authHeaders = new Headers();
    const { url, anonKey } = runtimeConfig.supabase;
    if (
        needsSessionRefresh(request.nextUrl.pathname, /^Bearer\s/i.test(request.headers.get('authorization') ?? '')) &&
        anonKey &&
        hasSupabaseAuthCookie(request.cookies.getAll(), url)
    ) {
        try {
            const { createServerSupabaseClient } = await import('./lib/supabaseServer');
            const supabase = await createServerSupabaseClient({
                getAll: () => request.cookies.getAll(),
                setAll(changes, headers) {
                    for (const { name, value, options } of changes) {
                        if (options.maxAge === 0) request.cookies.delete(name);
                        else request.cookies.set(name, value);
                    }
                    cookieChanges.push(...changes);
                    for (const [name, value] of Object.entries(headers)) authHeaders.set(name, value);
                },
            });
            // getSession rotates expired cookies. Access decisions use getServerSession's verified user.
            await supabase.auth.getSession();
            requestHeaders.set('cookie', request.cookies.toString());
        } catch (error) {
            captureException(error, { requestId, context: 'proxy: refresh session' });
        }
    }

    const response = NextResponse.next({
        request: {
            headers: requestHeaders,
        },
    });

    // Also attach to response headers
    response.headers.set('x-request-id', requestId);
    response.headers.set('Content-Security-Policy', csp);
    authHeaders.forEach((value, name) => response.headers.set(name, value));
    for (const { name, value, options } of cookieChanges) response.cookies.set(name, value, options);
    return response;
}

export const config = {
    matcher: [
        // Console prefetches can render Server Components, which cannot persist a refresh.
        '/dashboard/:path*',
        '/admin/:path*',
        {
            // Run on everything except static assets and Next's internal image
            // optimizer, so page navigations get a fresh CSP nonce. API routes
            // are included too, so every API response carries an x-request-id.
            source: '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
            // Public prefetches return route data and can skip the nonce and proxy call.
            missing: [
                { type: 'header', key: 'next-router-prefetch' },
                { type: 'header', key: 'purpose', value: 'prefetch' },
            ],
        },
    ],
};
