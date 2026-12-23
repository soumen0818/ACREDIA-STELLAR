'use client';

import type { ReactNode } from 'react';
import { ConsoleShell } from '@/components/console/ConsoleShell';
import { ContinuityBanner } from '@/components/institution/ContinuityBanner';
import { getConsoleNav } from '@/lib/consoleNav';
import { useAuth } from '@/contexts/AuthContext';

export default function DashboardLayout({ children }: { children: ReactNode }) {
    const { userRole } = useAuth();

    return (
        <ConsoleShell nav={getConsoleNav(userRole)}>
            {/* On every institution page, until a second person can issue (Issue #307). */}
            {userRole === 'institution' && <ContinuityBanner />}
            {children}
        </ConsoleShell>
    );
}
