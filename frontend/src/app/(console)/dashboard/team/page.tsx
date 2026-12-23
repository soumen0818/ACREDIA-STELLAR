'use client';

import { InstitutionConsolePage } from '@/components/console/InstitutionConsolePage';
import { TeamManager } from '@/components/institution/TeamManager';

/**
 * Team — /dashboard/team (Issue #307).
 *
 * Owners invite, re-role and remove their institution's members here, without
 * an Acredia admin, so the institution never depends on one person.
 */
export default function TeamPage() {
    return (
        <InstitutionConsolePage
            title="Team"
            subtitle="The people who can act for your institution"
        >
            {() => <TeamManager />}
        </InstitutionConsolePage>
    );
}
