import { expect, test, type Page } from '@playwright/test';
import { authSession, sessionUser } from '../fixtures/supabaseSession';

const projectCookie = 'sb-placeholder-auth-token';

async function mockSupabase(page: Page) {
    const session = authSession();
    await page.route('https://placeholder.supabase.co/auth/v1/**', (route) => {
        const url = new URL(route.request().url());
        if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
            return route.fulfill({ json: session });
        }
        if (url.pathname === '/auth/v1/user') return route.fulfill({ json: sessionUser });
        if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204 });
        return route.fulfill({ status: 400, json: { message: 'Unexpected test auth request' } });
    });
    await page.route('**/rest/v1/profiles?*', (route) => route.fulfill({ json: { role: 'student' } }));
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

    await page.goto('/auth/login');
    await page.locator('#email').fill(sessionUser.email);
    await page.locator('#password').fill('fixture-password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('navigation', { name: 'Student navigation' })).toBeVisible();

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

test('an existing invite link establishes a cookie-backed session', async ({ page }) => {
    const { access_token, refresh_token } = await mockSupabase(page);
    const fragment = new URLSearchParams({ access_token, refresh_token, type: 'invite' });

    await page.goto(`/auth/accept-invite?next=/dashboard#${fragment}`);
    await expect(page.locator('#password')).toBeVisible();
    await expect(page).toHaveURL(/\/auth\/accept-invite\?next=\/dashboard$/);
    expect(await page.context().cookies()).toEqual(expect.arrayContaining([
        expect.objectContaining({ name: projectCookie }),
    ]));
});
