import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { generateOnboardingLink } from '../src/lib/onboardingLink';

const REDIRECT = 'https://acredia.test/auth/confirm?next=/auth/accept-invite';

function client(generateLink: ReturnType<typeof vi.fn>) {
    return { auth: { admin: { generateLink } } } as unknown as SupabaseClient;
}

// URLSearchParams encodes the path in `next`; /auth/confirm decodes it.
const LINK = 'https://acredia.test/auth/confirm?next=%2Fauth%2Faccept-invite';

const ok = (token: string) => ({ data: { properties: { hashed_token: token } }, error: null });

describe('generateOnboardingLink', () => {
    it('returns an invite link for an address with no account yet', async () => {
        const generateLink = vi.fn(async () => ok('inv-token'));

        const result = await generateOnboardingLink(client(generateLink), 'new@uni.test', REDIRECT);

        expect(result).toEqual({
            link: `${LINK}&token_hash=inv-token&type=invite`,
            type: 'invite',
            error: null,
        });
        expect(generateLink).toHaveBeenCalledTimes(1);
    });

    it('falls back to a recovery link to the same page when the account already exists', async () => {
        // Provisioning creates the account first, so Supabase refuses the invite.
        const generateLink = vi
            .fn()
            .mockResolvedValueOnce({
                data: null,
                error: { name: 'AuthApiError', status: 422, code: 'email_exists', message: 'A user with this email address has already been registered' },
            })
            .mockResolvedValueOnce(ok('rec-token'));

        const result = await generateOnboardingLink(client(generateLink), 'poc@uni.test', REDIRECT);

        expect(result).toEqual({
            link: `${LINK}&token_hash=rec-token&type=recovery`,
            type: 'recovery',
            error: null,
        });
        expect(generateLink).toHaveBeenLastCalledWith({
            type: 'recovery',
            email: 'poc@uni.test',
            options: { redirectTo: REDIRECT },
        });
    });

    it('reports any other failure without retrying', async () => {
        const failure = { status: 500, code: 'unexpected_failure', message: 'boom' };
        const generateLink = vi.fn(async () => ({ data: null, error: failure }));

        const result = await generateOnboardingLink(client(generateLink), 'x@uni.test', REDIRECT);

        expect(result).toEqual({ link: null, type: 'invite', error: failure });
        expect(generateLink).toHaveBeenCalledTimes(1);
    });

    it('reports a failed recovery fallback', async () => {
        const recoveryFailure = { status: 500, message: 'smtp down' };
        const generateLink = vi
            .fn()
            .mockResolvedValueOnce({ data: null, error: { status: 422, code: 'email_exists', message: 'exists' } })
            .mockResolvedValueOnce({ data: null, error: recoveryFailure });

        const result = await generateOnboardingLink(client(generateLink), 'x@uni.test', REDIRECT);

        expect(result).toEqual({ link: null, type: 'recovery', error: recoveryFailure });
    });
});
