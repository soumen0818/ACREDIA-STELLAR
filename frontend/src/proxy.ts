import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { buildCspString } from './lib/securityHeaders';
import { CONSOLE_HEADER, encodeConsoleState, resolveConsoleAccess } from './lib/consoleSession';
import { buildAuthRedirect } from './lib/authFlow';
import type { CookieMethodsServer, SetAllCookies } from '@supabase/ssr';
import { captureException } from './lib/debug';
import { runtimeConfig } from './lib/runtimeConfig';
import { hasSupabaseAuthCookie } from './lib/supabaseAuthCookies';

function consoleRedirect(pathname: string, role: string): string | null {
    const [, section, page] = pathname.split('/');
    if (section === 'admin') return role === 'admin' ? null : '/dashboard';
    if (!page) return role === 'admin' ? '/admin' : null;
    if (page === 'settings') return null;
    const requiredRole = ['credentials', 'wallet'].includes(page) ? 'student' : 'institution';
    return role === requiredRole ? null : '/dashboard';
}

function needsApiRefresh(pathname: string): boolean {
    return (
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
    const { pathname, search } = request.nextUrl;
    const isConsole = /^\/(dashboard|admin)(\/|$)/.test(pathname);
    let destination = isConsole ? buildAuthRedirect(pathname, search) : null;
    requestHeaders.delete(CONSOLE_HEADER);
    if (isConsole || (needsApiRefresh(pathname) && anonKey && hasSupabaseAuthCookie(request.cookies.getAll(), url))) {
        try {
            const { createServerSupabaseClient, getServerSession } = await import('./lib/supabaseServer');
            const adapter: CookieMethodsServer = {
                getAll: () => request.cookies.getAll(),
                setAll(changes, headers) {
                    for (const { name, value, options } of changes) {
                        if (options.maxAge === 0) request.cookies.delete(name);
                        else request.cookies.set(name, value);
                    }
                    cookieChanges.push(...changes);
                    for (const [name, value] of Object.entries(headers)) authHeaders.set(name, value);
                },
            };
            if (isConsole) {
                const session = await getServerSession({ cookies: request.cookies, adapter });
                if (session?.user) {
                    const access = session.accessToken === null
                        ? { userRole: session.role, institution: session.institution ?? null }
                        : await resolveConsoleAccess(await createServerSupabaseClient(adapter), session.user);
                    destination = consoleRedirect(pathname, access.userRole);
                    if (!destination) requestHeaders.set(CONSOLE_HEADER, encodeConsoleState(session, access));
                }
            } else {
                const supabase = await createServerSupabaseClient(adapter);
                await supabase.auth.getSession();
            }
            requestHeaders.set('cookie', request.cookies.toString());
        } catch (error) {
            captureException(error, { requestId, context: 'proxy: refresh session' });
        }
    }

    const response = destination
        ? NextResponse.redirect(new URL(destination, request.url))
        : NextResponse.next({ request: { headers: requestHeaders } });
    if (destination) response.headers.set('Cache-Control', 'private, no-store');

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
