'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { captureException, debugLog } from '@/lib/debug';
import { api } from '@/lib/client/apiClient';
import { useStellarAccount } from '@/contexts/StellarContext';
import { useAuth, useConsoleInstitution } from '@/contexts/AuthContext';

export interface InstitutionProfile {
    /** Empty until the institution row has been loaded or created. */
    institutionId: string;
    institutionName: string;
    /** The connected wallet, which is what issuance signs with. */
    institutionWallet: string;
    /** KYB status: `pending` | `verified` | `rejected` | `suspended`. */
    status: string;
    /** Wallet address persisted on the institution row. */
    linkedWalletAddress: string | null;
    /** Currently connected wallet address, or `null`. */
    address: string | null;
    loading: boolean;
    linkingWallet: boolean;
    /**
     * True when the signed-in user has an institution role but no institution
     * record. Since Issue #239 this is a provisioning error to surface, not a
     * cue to create one.
     */
    unlinked: boolean;
}

/** The server resolves membership. Wallet connection remains local to this browser. */
export function useInstitutionProfile(): InstitutionProfile {
    const { user, userRole } = useAuth();
    const { address } = useStellarAccount();
    const institution = useConsoleInstitution();
    const institutionId = institution?.id ?? '';
    const [institutionWalletAddress, setInstitutionWalletAddress] = useState(institution?.walletAddress ?? null);
    const [linkingInstitutionWallet, setLinkingInstitutionWallet] = useState(false);
    const walletLinkInFlight = useRef<string | null>(null);

    useEffect(() => {
        const linkConnectedWallet = async () => {
            if (!user?.id || userRole !== 'institution' || !institutionId || !address) {
                return;
            }

            if (institutionWalletAddress?.toLowerCase() === address.toLowerCase()) {
                return;
            }

            if (walletLinkInFlight.current === address) {
                return;
            }

            walletLinkInFlight.current = address;
            setLinkingInstitutionWallet(true);

            try {
                const payload = await api.post<{
                    success: true;
                    walletAddress?: string | null;
                    changed?: boolean;
                }>('/api/institution/link-wallet', { walletAddress: address });

                // Always sync local state with the persisted wallet address so
                // the mismatch guard does not keep re-triggering on re-renders,
                // regardless of whether the DB row actually changed.
                setInstitutionWalletAddress(payload.walletAddress ?? address);
                debugLog('Connected wallet linked to institution profile.');
                if (payload.changed) {
                    toast.success('Institution wallet linked');
                }
            } catch (error) {
                captureException(error, { context: 'linkConnectedWallet' });
                toast.error('Failed to link connected wallet to your institution');
            } finally {
                // Always clear the in-flight guard so a failed or interrupted
                // attempt never permanently blocks future link attempts
                // (e.g. after React StrictMode double-invocation or a transient error).
                walletLinkInFlight.current = null;
                setLinkingInstitutionWallet(false);
            }
        };

        linkConnectedWallet();
    }, [address, institutionId, institutionWalletAddress, user?.id, userRole]);

    return {
        institutionId,
        institutionName: institution?.name || 'Institution',
        institutionWallet: address || '',
        status: institution?.status ?? 'pending',
        linkedWalletAddress: institutionWalletAddress,
        address,
        loading: false,
        linkingWallet: linkingInstitutionWallet,
        unlinked: userRole === 'institution' && !institutionId,
    };
}
