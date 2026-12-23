'use client';

import type { ReactNode } from 'react';
import { ConsoleShell } from '@/components/console/ConsoleShell';
import { CONSOLE_NAV } from '@/lib/consoleNav';

export default function AdminLayout({ children }: { children: ReactNode }) {
    return <ConsoleShell nav={CONSOLE_NAV.admin}>{children}</ConsoleShell>;
}
