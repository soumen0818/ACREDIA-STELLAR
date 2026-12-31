import type { SupabaseClient } from '@supabase/supabase-js';
import { buildConfirmationLink } from './authFlow';

export interface OnboardingLinkResult {
    /** The `/auth/confirm` link to hand to the user, or null when none could be made. */
    link: string | null;
    type: 'invite' | 'recovery';
    error: unknown;
}

function isEmailExists(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;
    const { code, status, message } = error as { code?: unknown; status?: unknown; message?: unknown };
    if (code === 'email_exists' || code === 'user_already_exists') return true;
    return status === 422 && /already (been )?registered|already exists/i.test(String(message ?? ''));
}

/**
 * A single-use link that signs an account in for the first time and lands on
 * `redirectTo` (for example `/auth/confirm?next=/auth/accept-invite`).
 *
 * Supabase only issues `invite` links for addresses that have no account yet,
 * and answers `email_exists` otherwise. Provisioning creates the account first
 * (its id is needed for the rows that reference it), and re-invites target an
 * existing account, so in those cases a `recovery` link to the same
 * destination is issued instead. `/auth/confirm` verifies either type and the
 * user still lands on the page that sets their first password.
 *
 * No email is sent: `generateLink` only returns the link.
 */
export async function generateOnboardingLink(
    client: SupabaseClient,
    email: string,
    redirectTo: string,
): Promise<OnboardingLinkResult> {
    const invite = await client.auth.admin.generateLink({ type: 'invite', email, options: { redirectTo } });
    if (!invite.error) {
        return {
            link: buildConfirmationLink(redirectTo, 'invite', invite.data?.properties?.hashed_token),
            type: 'invite',
            error: null,
        };
    }
    if (!isEmailExists(invite.error)) {
        return { link: null, type: 'invite', error: invite.error };
    }

    const recovery = await client.auth.admin.generateLink({ type: 'recovery', email, options: { redirectTo } });
    return {
        link: recovery.error
            ? null
            : buildConfirmationLink(redirectTo, 'recovery', recovery.data?.properties?.hashed_token),
        type: 'recovery',
        error: recovery.error ?? null,
    };
}
