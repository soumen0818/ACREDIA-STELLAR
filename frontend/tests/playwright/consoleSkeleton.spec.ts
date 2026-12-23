import { expect, test } from '@playwright/test';
import { createE2eState, installE2eRoutes, seedE2eState, soloTeam } from './e2e-support';

for (const viewport of [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'mobile', width: 390, height: 844 },
]) {
    test(`the ${viewport.name} loading frame aligns with the console`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await seedE2eState(page, createE2eState({ roleResolutionDelayMs: 4_000 }));
        await installE2eRoutes(page, {
            team: [
                ...soloTeam(),
                { id: 'member-2', name: 'Second Issuer', email: 'issuer@acredia.test', role: 'issuer', status: 'active' },
            ],
        });
        const profile = Promise.withResolvers<void>();
        await page.route('**/rest/v1/institutions?*', async (route) => {
            await profile.promise;
            await route.fallback();
        });

        await page.goto('/dashboard/issue', { waitUntil: 'domcontentloaded' });
        const main = page.getByRole('main');
        const loading = main.getByRole('status').filter({ hasText: 'Loading console' });
        const sidebar = page.locator('aside').first();
        const mobileBar = page.locator('header:has(+ main)');
        const desktop = viewport.name === 'desktop';
        const chrome = desktop ? sidebar : mobileBar;
        const screenshotOptions = {
            animations: 'disabled',
            style: 'nextjs-portal { visibility: hidden; }',
        } as const;

        try {
            await expect(loading).toBeAttached();
            await expect(chrome).toBeVisible();
            await expect(desktop ? mobileBar : sidebar).toBeHidden();
            const loadingBounds = await main.boundingBox();
            const chromeBounds = await chrome.boundingBox();
            expect(loadingBounds).not.toBeNull();
            expect(chromeBounds).not.toBeNull();
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
            await page.screenshot({ ...screenshotOptions, path: testInfo.outputPath('loading.png') });

            if (desktop) {
                await expect(page.getByRole('navigation', { name: 'Institution navigation' })).toBeVisible();
            } else {
                await expect(page.getByRole('button', { name: 'Open navigation' })).toBeVisible();
            }
            // The institution request is still pending inside the persistent shell.
            await expect(main).toHaveCount(1);
            await expect(loading).toBeAttached();
            const profileBounds = await main.boundingBox();
            expect(profileBounds).toMatchObject({
                x: loadingBounds?.x,
                y: loadingBounds?.y,
                width: loadingBounds?.width,
            });
            expect(await chrome.boundingBox()).toEqual(chromeBounds);
        } finally {
            profile.resolve();
        }

        await expect(page.getByRole('heading', { name: 'Issue credential', level: 1 })).toBeVisible();
        await expect(loading).toHaveCount(0);
        await page.screenshot({ ...screenshotOptions, path: testInfo.outputPath('loaded.png') });
    });
}

test('dashboard shows at most one loading state before the overview', async ({ page }) => {
    await seedE2eState(page, createE2eState({ roleResolutionDelayMs: 3000 }));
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
    const profile = Promise.withResolvers<void>();
    await page.route('**/rest/v1/institutions?*', async route => {
        await profile.promise;
        await route.fallback();
    });
    try {
        await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
        await expect(page.getByText('Loading console', { exact: true })).toHaveCount(1);
        await expect(page.locator('html')).toHaveAttribute('data-loading-states', '1');
    } finally {
        profile.resolve();
    }
    await expect(page.getByRole('heading', { name: 'Account information' })).toBeVisible();
    await expect(page.getByText('Loading console', { exact: true })).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('data-loading-states', '1');
});
