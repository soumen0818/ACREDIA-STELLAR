import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { RecordAuthorizationForm } from '../src/components/admin/RecordAuthorizationForm';

/**
 * With a multisig contract owner, `authorize_issuer` is signed outside the app
 * (see docs/deployments/2026-10-30-testnet-redeploy.md §3). Admins then need a
 * place to record the transaction, or the institution stays "pending" and can
 * never issue. This form is that place.
 */
describe('RecordAuthorizationForm', () => {
    it('asks for a transaction hash and starts with the submit button disabled', () => {
        const html = renderToStaticMarkup(
            <RecordAuthorizationForm walletAddress="GABC" onRecorded={() => {}} />,
        );
        expect(html).toContain('Record on-chain authorization');
        expect(html).toContain('id="authorization-tx-hash"');
        expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/);
    });

    it('is shown on the admin institution page for a linked, unverified wallet', () => {
        const page = fs.readFileSync(
            path.join(__dirname, '../src/app/(console)/admin/institutions/[id]/page.tsx'),
            'utf8',
        );
        expect(page).toMatch(
            /institution\.walletAddress && !institution\.verified && \(\s*<RecordAuthorizationForm/,
        );
    });

    it('posts to the endpoint that verifies the transaction on-chain', () => {
        const src = fs.readFileSync(
            path.join(__dirname, '../src/components/admin/RecordAuthorizationForm.tsx'),
            'utf8',
        );
        expect(src).toContain("api.post('/api/admin/update-authorization'");
    });
});
