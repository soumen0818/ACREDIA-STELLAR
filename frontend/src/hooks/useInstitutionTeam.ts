'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/client/apiClient';
import { captureException } from '@/lib/debug';
import type { ContinuityAssessment } from '@/lib/institutionContinuity';
import type { InstitutionMemberView } from '@/lib/institutionMembers';

/** Fired after any change to the team, so every view of it refreshes. */
export const TEAM_CHANGED_EVENT = 'acredia:team-changed';

export function notifyTeamChanged(): void {
    window.dispatchEvent(new Event(TEAM_CHANGED_EVENT));
}

export interface InstitutionTeamState {
    loading: boolean;
    error: string | null;
    members: InstitutionMemberView[];
    continuity: ContinuityAssessment | null;
    canManage: boolean;
    refresh: () => Promise<void>;
}

/**
 * The caller's institution team and its continuity status (Issue #307).
 * Refreshes whenever {@link notifyTeamChanged} fires.
 */
export function useInstitutionTeam(): InstitutionTeamState {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [members, setMembers] = useState<InstitutionMemberView[]>([]);
    const [continuity, setContinuity] = useState<ContinuityAssessment | null>(null);
    const [canManage, setCanManage] = useState(false);

    const refresh = useCallback(async () => {
        try {
            const payload = await api.get<{
                members: InstitutionMemberView[];
                continuity: ContinuityAssessment;
                canManage: boolean;
            }>('/api/institution/members');
            setMembers(payload.members);
            setContinuity(payload.continuity);
            setCanManage(payload.canManage);
            setError(null);
        } catch (err) {
            if (!(err instanceof ApiError) || err.status >= 500) {
                captureException(err, { context: 'useInstitutionTeam' });
            }
            setError(err instanceof Error ? err.message : 'Failed to load your team');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void refresh();
        const onChange = () => void refresh();
        window.addEventListener(TEAM_CHANGED_EVENT, onChange);
        return () => window.removeEventListener(TEAM_CHANGED_EVENT, onChange);
    }, [refresh]);

    return { loading, error, members, continuity, canManage, refresh };
}
