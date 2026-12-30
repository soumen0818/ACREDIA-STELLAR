import { expect, test, type Page } from '@playwright/test';
import { authSession, sessionUser } from '../fixtures/supabaseSession';
import { E2E_SESSION_COOKIE } from '../fixtures/e2eSessionCookie';

const projectCookie = 'sb-placeholder-auth-token';

async function mockSupabase(page: Page) {
    const session = authSession();
    await page.route('https://placeholder.supabase.co/auth/v1/**', async (route) => {
        const url = new URL(route.request().url());
        if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
            // Browser interception cannot mock the proxy's server-side Auth request.
            await page.context().addCookies([{
                name: E2E_SESSION_COOKIE,
                value: encodeURIComponent(JSON.stringify({ user: sessionUser, role: 'student' })),
                url: new URL(page.url()).origin,
                httpOnly: true,
            }]);
            return route.fulfill({ json: session });
        }
        if (url.pathname === '/auth/v1/user') return route.fulfill({ json: sessionUser });
        if (url.pathname === '/auth/v1/logout') {
            await page.context().clearCookies({ name: E2E_SESSION_COOKIE });
            return route.fulfill({ status: 204 });
        }
        return route.fulfill({ status: 400, json: { message: 'Unexpected test auth request' } });
    });
    await page.route('**/rest/v1/profiles?*', (route) => route.fulfill({ json: { role: 'student' } }));
    // The student dashboard calls these on mount. Unmocked, the server rejects
    // the fixture token (it cannot be validated against a real Supabase), the
    // API client answers the 401 with a refresh, the mocked refresh fails, and
    // supabase-js signs out — clearing the very cookie this spec asserts on,
    // a few hundred milliseconds after sign-in.
    await page.route('**/api/student/provision', (route) => route.fulfill({ json: { success: true } }));
    await page.route('**/api/student/credentials?*', (route) =>
        route.fulfill({ json: { success: true, credentials: [], total: 0, totalPages: 0 } }),
    );
    return session;
}

test('sign-in and reload use cookies, and sign-out clears cookies and legacy storage', async ({ page }) => {
    await mockSupabase(page);
    await page.addInitScript((key) => {
        if (!sessionStorage.getItem('legacy-session-seeded')) {
            window.localStorage.setItem(key, 'legacy session fixture');
            sessionStorage.setItem('legacy-session-seeded', 'true');
        }
    }, projectCookie);

    await page.goto('/dashboard/credentials?from=bookmark');
    await expect(page).toHaveURL(/\/auth\/login\?next=/);
    await page.locator('#email').fill(sessionUser.email);
    await page.locator('#password').fill('fixture-password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('navigation', { name: 'Student navigation' })).toBeVisible();

    await expect(page).toHaveURL(/\/dashboard\/credentials\?from=bookmark$/);
    const readCookies = async () => (await page.context().cookies()).filter(
        ({ name }) => name === projectCookie || name.startsWith(`${projectCookie}.`),
    );
    expect(await readCookies()).toEqual(expect.arrayContaining([
        expect.objectContaining({ sameSite: 'Lax', path: '/' }),
    ]));
    expect(await page.evaluate((key) => localStorage.getItem(key), projectCookie)).toBeNull();

    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Student navigation' })).toBeVisible();
    await page.evaluate((key) => localStorage.setItem(key, 'legacy session fixture'), projectCookie);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect.poll(readCookies).toEqual([]);
    expect(await page.evaluate((key) => localStorage.getItem(key), projectCookie)).toBeNull();
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/auth\/login/);
    expect(await page.evaluate((key) => localStorage.getItem(key), projectCookie)).toBeNull();
});

test('invite setup starts from a signed-in cookie session', async ({ page, baseURL }) => {
    const session = await mockSupabase(page);
    await page.context().addCookies([{
        name: projectCookie,
        value: 'base64-' + Buffer.from(JSON.stringify(session)).toString('base64url'),
        url: baseURL,
    }]);
    await page.goto('/auth/accept-invite');
    await expect(page.locator('#password')).toBeVisible();
});

test('signed-out issue requests redirect before any console HTML is served', async ({ request }) => {
    const response = await request.get('/dashboard/issue', { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    const location = new URL(response.headers().location, response.url());
    expect(location.pathname).toBe('/auth/login');
    expect(location.searchParams.get('next')).toBe('/dashboard/issue');
    expect(await response.text()).not.toMatch(/<html|<script|<!doctype/i);
});
