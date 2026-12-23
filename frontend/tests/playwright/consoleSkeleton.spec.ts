import { expect, test } from '@playwright/test';
import { createE2eState, installE2eRoutes, seedE2eState, soloTeam } from './e2e-support';

// Since #365 the proxy resolves the role and institution server-side and the
// layout hands them to the client, so a console page arrives already populated
// inside the persistent chrome: there is no client-side institution lookup
// left to hold open, and no loading frame should be left behind.
for (const viewport of [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'mobile', width: 390, height: 844 },
]) {
    test(`the ${viewport.name} console renders inside the persistent chrome`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await seedE2eState(page, createE2eState());
        await installE2eRoutes(page, {
            team: [
                ...soloTeam(),
                { id: 'member-2', name: 'Second Issuer', email: 'issuer@acredia.test', role: 'issuer', status: 'active' },
            ],
        });

        await page.goto('/dashboard/issue', { waitUntil: 'domcontentloaded' });
        const main = page.getByRole('main');
        const loading = main.getByRole('status').filter({ hasText: 'Loading console' });
        const sidebar = page.locator('aside').first();
        const mobileBar = page.locator('header:has(+ main)');
        const desktop = viewport.name === 'desktop';
        const chrome = desktop ? sidebar : mobileBar;

        await expect(page.getByRole('heading', { name: 'Issue credential', level: 1 })).toBeVisible();
        await expect(chrome).toBeVisible();
        await expect(desktop ? mobileBar : sidebar).toBeHidden();
        if (desktop) {
            await expect(page.getByRole('navigation', { name: 'Institution navigation' })).toBeVisible();
        } else {
            await expect(page.getByRole('button', { name: 'Open navigation' })).toBeVisible();
        }
        await expect(main).toHaveCount(1);
        await expect(loading).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
        await page.screenshot({
            animations: 'disabled',
            style: 'nextjs-portal { visibility: hidden; }',
            path: testInfo.outputPath('loaded.png'),
        });
    });
}

test('dashboard shows at most one loading state before the overview', async ({ page }) => {
    await seedE2eState(page, createE2eState());
    await installE2eRoutes(page);
    await page.addInitScript(() => {
        let wasLoading = false;
        let count = 0;
        const observe = () => {
            const loading = Array.from(document.querySelectorAll('[role="status"]'))
                .find(node => node.textContent === 'Loading console' && node.getClientRects().length);
            // A continuous skeleton across hydration is one visible loading period.
            if (loading && !wasLoading) count++;
            wasLoading = Boolean(loading);
            document.documentElement.dataset.loadingStates = String(count);
            requestAnimationFrame(observe);
        };
        requestAnimationFrame(observe);
    });
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Account information' })).toBeVisible();
    await expect(page.getByText('Loading console', { exact: true })).toHaveCount(0);
    // The route-level skeleton may stream once before the server render lands
    // (or not at all); a second loading period would mean a client-side refetch.
    await expect(page.locator('html')).toHaveAttribute('data-loading-states', /^[01]$/);
});
