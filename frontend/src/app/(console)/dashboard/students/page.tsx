'use client';

import { InstitutionConsolePage } from '@/components/console/InstitutionConsolePage';
import { StudentRoster } from '@/components/institution/StudentRoster';

/** Student roster — /dashboard/students (Issue #241). */
export default function StudentsPage() {
    return (
        <InstitutionConsolePage
            title="Students"
            subtitle="Add, correct, invite, and deactivate the students on your roster"
        >
            {() => <StudentRoster />}
        </InstitutionConsolePage>
    );
}
