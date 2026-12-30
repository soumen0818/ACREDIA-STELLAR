/**
 * How a credential being issued will be tied to the institution's roster.
 *
 * A credential is linked to a roster entry when the confirm step finds a
 * roster student with the same wallet address. A credential issued to a wallet
 * that is on no roster entry is valid on-chain but belongs to nobody in the
 * app: it shows on no student dashboard and no account can claim it. Issuing
 * therefore settles the roster first, and this decides how.
 */

/** The roster fields the issue form needs. */
export interface RosterStudentSummary {
    id: string;
    name: string;
    email: string;
    walletAddress: string | null;
    status: string;
}

export type RosterLinkPlan =
    /** A roster entry already holds this wallet; the credential links to it. */
    | { kind: 'linked'; student: RosterStudentSummary }
    /** The chosen student has no wallet on file; it is saved to their entry first. */
    | { kind: 'save-wallet'; student: RosterStudentSummary; wallet: string }
    /** The chosen student has a different wallet on file; issuing would orphan the credential. */
    | { kind: 'wallet-mismatch'; student: RosterStudentSummary }
    /** Nobody on the roster; the student can be added (invited) first. */
    | { kind: 'add'; name: string; email: string; wallet: string }
    /** Nobody on the roster and no email to add them with. */
    | { kind: 'cannot-add' };

export function planRosterLink(input: {
    /** The student chosen from the roster picker, if any. */
    picked: RosterStudentSummary | null;
    /** A roster student whose wallet exactly matches the form's wallet, if any. */
    walletMatch: RosterStudentSummary | null;
    name: string;
    email: string;
    wallet: string;
}): RosterLinkPlan {
    const wallet = input.wallet.trim();
    const { picked } = input;

    if (picked) {
        if (!picked.walletAddress) return { kind: 'save-wallet', student: picked, wallet };
        if (picked.walletAddress === wallet) return { kind: 'linked', student: picked };
        return { kind: 'wallet-mismatch', student: picked };
    }

    if (input.walletMatch) return { kind: 'linked', student: input.walletMatch };

    const email = input.email.trim();
    if (!email) return { kind: 'cannot-add' };
    return { kind: 'add', name: input.name.trim(), email, wallet };
}

/** Whether issuing must stop until the form is corrected. */
export function blocksIssue(plan: RosterLinkPlan): boolean {
    return plan.kind === 'wallet-mismatch';
}
