import { NextRequest, NextResponse } from 'next/server';
import {
    getServiceRoleClient,
    requireAuthenticatedRequest,
} from '@/lib/serverAuth';
import { enforceRateLimit } from '@/lib/rateLimit';
import { structuredLog, captureException } from '@/lib/debug';

export const dynamic = 'force-dynamic';

/**
 * Links a signed-in student account to its existing student record.
 *
 * Since Issue #239 removed self-registration this route only ever *links* —
 * it adopts a record an institution provisioned (Issue #241) or a claim
 * created (Issue #243), and returns 404 when there is nothing to adopt.
 */

const STUDENT_PROVISION_RATE_LIMIT = {
    windowSeconds: 60,
    maxRequests: 60,
    prefix: 'student-provision',
} as const;

export async function POST(request: NextRequest) {
    const requestId = request.headers.get('x-request-id') || 'unknown';
    try {
        const rateLimitResponse = await enforceRateLimit(request, STUDENT_PROVISION_RATE_LIMIT);
        if (rateLimitResponse) {
            return rateLimitResponse;
        }

        const authCheck = await requireAuthenticatedRequest(request);
        if (!authCheck.ok) {
            return NextResponse.json(
                { success: false, error: authCheck.error },
                { status: authCheck.status },
            );
        }

        const serviceClient = getServiceRoleClient();
        const { data: authUser, error: authError } = await serviceClient.auth.admin.getUserById(
            authCheck.userId,
        );

        if (authError || !authUser?.user) {
            structuredLog('ERROR', 'Error fetching auth user', requestId, { error: authError });
            return NextResponse.json(
                { success: false, error: 'Failed to retrieve auth user details' },
                { status: 400 },
            );
        }

        // Enforce email verification before linking / provisioning
        const emailConfirmedAt = authUser.user.email_confirmed_at;
        if (!emailConfirmedAt) {
            return NextResponse.json(
                { success: false, error: 'Email verification is required before provisioning/linking your student profile.' },
                { status: 403 },
            );
        }

        const userEmail = authUser.user.email ?? '';
        if (!userEmail) {
            return NextResponse.json(
                { success: false, error: 'User email is missing' },
                { status: 400 },
            );
        }

        // An account can be on several institutions' rosters (one entry per
        // institution). Sign-in links it to every entry carrying its verified
        // email that no other account holds, so a roster entry added by a
        // second institution shows up without a separate invite.
        const STUDENT_COLUMNS = 'id, email, auth_user_id, wallet_address, institution_id';

        const { data: byEmail, error: fetchEmailError } = await serviceClient
            .from('students')
            .select(STUDENT_COLUMNS)
            .eq('email', userEmail.toLowerCase());

        if (fetchEmailError) {
            structuredLog('ERROR', 'Error fetching student by email', requestId, { error: fetchEmailError });
            return NextResponse.json(
                { success: false, error: 'Database error' },
                { status: 500 },
            );
        }

        // NEVER adopt a row that belongs to a different account.
        const adoptable = (byEmail ?? []).filter((row) => !row.auth_user_id);
        for (const row of adoptable) {
            const { error: linkError } = await serviceClient
                .from('students')
                .update({ auth_user_id: authCheck.userId })
                .eq('id', row.id)
                .is('auth_user_id', null);

            if (linkError) {
                // e.g. the account already holds a different entry at the same
                // institution. Leave this one for the institution to resolve
                // rather than failing the whole sign-in.
                structuredLog('WARN', 'Could not link a student roster entry', requestId, {
                    studentId: row.id,
                    error: linkError,
                });
            }
        }

        const { data: linked, error: fetchAuthError } = await serviceClient
            .from('students')
            .select(STUDENT_COLUMNS)
            .eq('auth_user_id', authCheck.userId);

        if (fetchAuthError) {
            structuredLog('ERROR', 'Error fetching student by auth_user_id', requestId, { error: fetchAuthError });
            return NextResponse.json(
                { success: false, error: 'Database error' },
                { status: 500 },
            );
        }

        if (linked && linked.length > 0) {
            return NextResponse.json({ success: true, student: linked[0], students: linked });
        }

        if ((byEmail ?? []).some((row) => row.auth_user_id && row.auth_user_id !== authCheck.userId)) {
            return NextResponse.json(
                { success: false, error: 'This email address is already linked to another student account.' },
                { status: 409 },
            );
        }

        // 3. No student record exists for this account.
        //
        //    This route links an account to a record that already exists; it no
        //    longer creates one. Self-registration was removed in Issue #239,
        //    and a student record is created either by their institution
        //    (Issue #241) or by a wallet-ownership claim (Issue #243). Creating
        //    one here would reopen exactly the hole those issues closed.
        structuredLog('INFO', 'No student record to link for account', requestId, {
            userId: authCheck.userId,
        });

        return NextResponse.json(
            {
                success: false,
                error: 'No student record is linked to this account. Ask your institution to add you, or claim your credentials with the wallet they were issued to.',
                claimUrl: '/claim',
            },
            { status: 404 },
        );
    } catch (err) {
        captureException(err, { requestId, context: 'POST /api/student/provision' });
        return NextResponse.json(
            { success: false, error: 'Failed to provision student profile' },
            { status: 500 },
        );
    }
}
