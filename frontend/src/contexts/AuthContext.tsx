'use client';

import { createContext, useContext, useEffect, useRef } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase, signOut } from '@/lib/supabase';
import { getE2eState } from '@/lib/e2e';
import type { ConsoleAccess, ConsoleInstitution } from '@/lib/consoleSession';
import type { RoleState } from '@/types';

interface AuthContextType {
    user: User | null;
    loading: boolean;
    userRole: RoleState;
    signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);
const InstitutionContext = createContext<ConsoleInstitution | null>(null);

export function AuthProvider({ children, initialState }: {
    children: React.ReactNode;
    initialState: ConsoleAccess & { user: User };
}) {
    const { user, userRole, institution } = initialState;
    const signingOut = useRef(false);

    useEffect(() => {
        if (getE2eState()?.enabled) return;
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, active) => {
            // Re-enter the server access checks on a cross-tab logout or account switch.
            if (signingOut.current) return;
            if (event === 'SIGNED_OUT' || (active && active.user.id !== user.id)) {
                window.location.reload();
            }
        });
        return () => subscription.unsubscribe();
    }, [user.id]);

    const handleSignOut = async () => {
        signingOut.current = true;
        try {
            await signOut();
        } finally {
            signingOut.current = false;
        }
    };

    return (
        <AuthContext.Provider value={{ user, userRole, loading: false, signOut: handleSignOut }}>
            <InstitutionContext.Provider value={institution}>{children}</InstitutionContext.Provider>
        </AuthContext.Provider>
    );
}

export function useConsoleInstitution() {
    return useContext(InstitutionContext);
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used within an AuthProvider');
    return context;
}
