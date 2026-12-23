import 'server-only';

import type { SupabaseClient, User } from '@supabase/supabase-js';
import { resolveRoleAndMembership } from './roleResolver';
import { isTrustedAdminEmail } from './serverAuth';
import type { ServerSession } from './supabaseServer';
import type { RoleState } from '@/types';

export interface ConsoleInstitution {
    id: string;
    name: string;
    walletAddress: string | null;
    status: string;
}

export interface ConsoleAccess {
    userRole: RoleState;
    institution: ConsoleInstitution | null;
}

export async function resolveConsoleAccess(
    client: SupabaseClient,
    user: User | null,
): Promise<ConsoleAccess> {
    const unknown = { userRole: 'unknown', institution: null } as const;
    if (!user) return unknown;

    const { role, institutionId } = await resolveRoleAndMembership(client, user.id, true);
    if (role === 'admin' && (!user.email || !isTrustedAdminEmail(user.email))) return unknown;
    if (!institutionId) return { userRole: role, institution: null };

    const { data, error } = await client.from('institutions')
        .select('id, name, wallet_address, status')
        .eq('id', institutionId)
        .maybeSingle();
    if (error) throw error;
    if (!data) return unknown;

    return {
        userRole: 'institution',
        institution: {
            id: data.id,
            name: data.name,
            walletAddress: data.wallet_address ?? null,
            status: data.status ?? 'pending',
        },
    };
}

// Proxy overwrites this request-only header on every console navigation.
// Only send display fields to the layout, never tokens or arbitrary metadata.
export const CONSOLE_HEADER = 'x-acredia-console';

export function encodeConsoleState(session: ServerSession, access: ConsoleAccess) {
    const { user } = session;
    const name = user.user_metadata?.name;
    const state = {
        ...access,
        user: {
            id: user.id,
            email: user.email,
            user_metadata: { name: typeof name === 'string' ? name.slice(0, 200) : undefined },
            app_metadata: {},
            aud: 'aud' in user ? user.aud : 'authenticated',
            created_at: 'created_at' in user ? user.created_at : '',
        },
    };
    return Buffer.from(JSON.stringify(state)).toString('base64url');
}

export function readConsoleState(headers: Pick<Headers, 'get'>): (ConsoleAccess & { user: User }) | null {
    const value = headers.get(CONSOLE_HEADER);
    return value ? JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) : null;
}
