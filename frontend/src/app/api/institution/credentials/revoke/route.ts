import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { normalizeTransactionHash } from '@/lib/adminAuthorizationVerification';
import { hasCredentialRevocationEvent } from '@/lib/credentialConfirmation';
import { captureException } from '@/lib/debug';
import { canWrite } from '@/lib/institutionMembership';
import { enforceRateLimit } from '@/lib/rateLimit';
import { getServiceRoleClient, requireInstitutionRequest } from '@/lib/serverAuth';
import { sorobanServer } from '@/lib/sorobanServer';
import { getContractAddress } from '@/lib/stellar';

const revokeRequestSchema = z.object({
    credentialId: z.string().uuid(),
    transactionHash: z.string().transform(normalizeTransactionHash).pipe(z.string()),
});

function fail(error: string, status: number) {
    return NextResponse.json({ success: false, error }, { status });
}

export async function POST(request: NextRequest) {
    try {
        const auth = await requireInstitutionRequest(request);
        if (!auth.ok) return fail(auth.error, auth.status);
        if (!auth.institutionId || !auth.memberRole || !canWrite(auth.memberRole)) {
            return fail('Issuer access required', 403);
        }

        const limited = await enforceRateLimit(request, {
            prefix: 'institution-credential-revoke',
            windowSeconds: 60,
            maxRequests: 30,
            identifier: auth.userId,
        });
        if (limited) return limited;

        const parsed = revokeRequestSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return fail('Invalid revocation confirmation payload', 400);

        const { credentialId, transactionHash } = parsed.data;
        const supabase = getServiceRoleClient();
        const { data: credential, error } = await supabase
            .from('credentials')
            .select('token_id, issuer_wallet_address')
            .eq('id', credentialId)
            .eq('institution_id', auth.institutionId)
            .maybeSingle();
        if (error) throw error;
        if (!credential) return fail('Credential not found', 404);

        const contractId = getContractAddress('CREDENTIAL_NFT');
        const transaction = await sorobanServer.getTransaction(transactionHash);
        if (
            transaction.status !== 'SUCCESS' ||
            !hasCredentialRevocationEvent(
                transaction,
                contractId,
                credential.token_id,
                credential.issuer_wallet_address,
            )
        ) {
            return fail('Transaction does not confirm this credential’s issuer revocation', 422);
        }

        const { data: updated, error: updateError } = await supabase
            .from('credentials')
            .update({
                revoked: true,
                revoked_at: new Date(transaction.createdAt * 1000).toISOString(),
                revocation_source: 'issuer',
            })
            .eq('id', credentialId)
            .eq('institution_id', auth.institutionId)
            .eq('token_id', credential.token_id)
            .eq('issuer_wallet_address', credential.issuer_wallet_address)
            .select('id')
            .maybeSingle();
        if (updateError) throw updateError;
        if (!updated) return fail('Credential not found', 404);

        return NextResponse.json({ success: true });
    } catch (error) {
        captureException(error, { context: 'POST /api/institution/credentials/revoke' });
        return fail('Failed to confirm credential revocation', 500);
    }
}
