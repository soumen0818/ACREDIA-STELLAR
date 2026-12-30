import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const page = readFileSync(join(__dirname, '../src/app/auth/accept-invite/page.tsx'), 'utf8');

describe('accept-invite page', () => {
    it('finishes the invitation when the password is already the one typed', () => {
        // Supabase answers 422 `same_password` on a second visit with the same
        // password; stopping there left the invite unaccepted for good.
        expect(page).toContain("updateError.code !== 'same_password'");
    });

    it('speaks to students as well as institution members', () => {
        expect(page).not.toContain("activating your institution's account");
        expect(page).toContain("acceptance?.role === 'student'");
    });
});
