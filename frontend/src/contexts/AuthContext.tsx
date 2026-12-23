'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase, signOut, safeGetSession } from '@/lib/supabase';
import { resolveUserRoleClient } from '@/lib/roleResolver';
import { getE2eState } from '@/lib/e2e';
import {
    createRoleSession,
    type RoleSession,
    type SessionState,
} from '@/lib/authSession';
import type { RoleState } from '@/types';

interface AuthContextType {
    user: User | null;
    loading: boolean;
    userRole: RoleState;
    signOut: () => Promise<void>;
}

// No default value: a component outside the provider would otherwise see a
// session that never finishes loading, with no sign the provider is missing.
const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children, initialState }: { children: React.ReactNode; initialState: SessionState }) {
    const [state, setState] = useState<SessionState>(initialState);
    const sessionRef = useRef<RoleSession | null>(null);

    useEffect(() => {
        // Same-user refreshes retain the role resolved by the server.
        const session = createRoleSession(
            (user) => resolveUserRoleClient(supabase, user),
            (patch) => setState((previous) => ({ ...previous, ...patch })),
            initialState.user?.id,
        );
        sessionRef.current = session;

        const e2eState = getE2eState();
        if (e2eState?.enabled && e2eState.session) {
            // Through the same path as a real session, so E2E tests exercise
            // the ordering above rather than a synchronous shortcut.
            void session.update(e2eState.session.user as unknown as User);
            return () => session.stop();
        }

        // Check active sessions
        safeGetSession()
            .then(({ data: { session: active } }) => session.update((active?.user ?? null) as User | null))
            .catch(() => session.clear());

        // Listen for auth changes
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, active) => {
            void session.update((active?.user ?? null) as User | null);
        });

        return () => {
            session.stop();
            subscription.unsubscribe();
        };
    }, [initialState.user?.id]);

    const handleSignOut = async () => {
        await signOut();
        sessionRef.current?.clear();
    };

    return (
        <AuthContext.Provider
            value={{
                user: state.user,
                loading: state.loading,
                userRole: state.userRole,
                signOut: handleSignOut,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        // Mounted by app/(console)/layout.tsx only (review §4.1).
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
