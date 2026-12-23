'use client';

import { InstitutionConsolePage } from '@/components/console/InstitutionConsolePage';
import { InstitutionAnalytics } from '@/components/institution/InstitutionAnalytics';

/** Issuance and verification analytics — /dashboard/analytics (formerly the "Analytics" tab). */
export default function AnalyticsPage() {
    return (
        <InstitutionConsolePage
            title="Analytics"
            subtitle="Issuance volume and verification activity"
        >
            {() => <InstitutionAnalytics />}
        </InstitutionConsolePage>
    );
}
