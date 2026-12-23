import { beforeEach, expect, it, vi } from 'vitest';
import { GET } from '@/app/auth/confirm/route';
import { buildConfirmationLink } from '@/lib/authFlow';

const verifyOtp = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabaseServer', () => ({
    createServerSupabaseClient: async () => ({ auth: { verifyOtp } }),
}));

const origin = 'https://acredia.test';
const callback = origin + '/auth/confirm';
beforeEach(() => {
    verifyOtp.mockReset().mockResolvedValue({ data: { session: {} }, error: null });
});

it.each([
    ['institution invite', 'invite', '/auth/accept-invite'],
    ['student invite', 'invite', '/auth/accept-invite'],
    ['member invite', 'invite', '/auth/accept-invite'],
    ['recovery', 'recovery', '/auth/reset-password'],
    ['POC handover', 'recovery', '/auth/reset-password'],
    ['magic link', 'magiclink', '/dashboard'],
] as const)('confirms %s', async (_, type, next) => {
    const url = type === 'magiclink'
        ? callback + '?token_hash=fixture&type=magiclink&next=/dashboard'
        : buildConfirmationLink(callback + '?next=' + next, type, 'fixture')!;
    const response = await GET(new Request(url));
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: 'fixture', type });
    expect(response.headers.get('location')).toBe(origin + next);
    expect(response.headers.get('cache-control')).toContain('no-store');
});

it.each(['https://outside.test', '//outside.test', '%2F%2Foutside.test'])('rejects %s', async next => {
    const response = await GET(new Request(callback + '?token_hash=x&type=invite&next=' + next));
    expect(response.headers.get('location')).toBe(origin + '/dashboard');
});

it.each(['expired', 'already used'])('handles %s links', async message => {
    verifyOtp.mockResolvedValue({ data: { session: null }, error: { message } });
    const response = await GET(new Request(callback + '?type=recovery&token_hash=x'));
    expect(response.headers.get('location')).toBe(origin + '/auth/link-expired');
});

it.each(['type=invite', 'token_hash=x&type=email_change'])('rejects malformed links %s', async query => {
    const response = await GET(new Request(callback + '?' + query));
    expect(response.headers.get('location')).toBe(origin + '/auth/link-expired');
    expect(verifyOtp).not.toHaveBeenCalled();
});
