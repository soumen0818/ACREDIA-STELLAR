import { expect, test, type Request } from '@playwright/test';
import { E2E_SESSION_COOKIE } from '../fixtures/e2eSessionCookie';
import { applyE2eState, createE2eState, seedE2eState } from './e2e-support';

async function sessionFromRequest(request: Request) {
    const header = await request.headerValue('cookie');
    const value = header?.split('; ').find((entry) => entry.startsWith(`${E2E_SESSION_COOKIE}=`));
    return value ? JSON.parse(decodeURIComponent(value.slice(E2E_SESSION_COOKIE.length + 1))) : null;
}

test('the first navigation and subsequent reloads carry the matching fixture identity', async ({ page }) => {
    const initial = createE2eState({ role: 'student' });
    await seedE2eState(page, initial);

    const response = await page.goto('/status');
    if (!response) throw new Error('Expected a response for the first console test navigation.');
    expect(await sessionFromRequest(response.request())).toEqual({
        user: initial.session?.user,
        role: 'student',
    });
    expect(await page.evaluate(() => document.cookie)).not.toContain(E2E_SESSION_COOKIE);

    const changed = createE2eState({
        role: 'admin',
        session: {
            user: { id: 'e2e-admin', email: 'admin@acredia.test' },
            access_token: 'e2e-admin-access-token',
        },
    });
    const nextNavigation = () => page.waitForRequest((request) => request.isNavigationRequest());

    const [roleChange] = await Promise.all([nextNavigation(), applyE2eState(page, changed)]);
    expect(await sessionFromRequest(roleChange)).toEqual({ user: changed.session?.user, role: 'admin' });
    expect(await page.evaluate(() => window.__ACREDIA_E2E__)).toMatchObject({
        session: { user: changed.session?.user },
        role: 'admin',
    });

    const [signOut] = await Promise.all([
        nextNavigation(),
        applyE2eState(page, { ...changed, session: null }),
    ]);
    expect(await sessionFromRequest(signOut)).toBeNull();
});
