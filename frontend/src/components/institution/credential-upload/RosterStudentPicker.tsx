'use client';

import { useEffect, useState } from 'react';
import { Search, UserCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/client/apiClient';
import type { RosterStudentSummary } from '@/lib/issueRosterLink';

const SEARCH_DELAY_MS = 250;
const MAX_RESULTS = 8;

function shortWallet(wallet: string): string {
    return `${wallet.slice(0, 6)}…${wallet.slice(-4)}`;
}

/**
 * Finds the recipient on the institution's roster, so a credential is issued
 * to a known student instead of to a name and wallet typed from scratch.
 */
export function RosterStudentPicker({
    selected,
    onSelect,
    onClear,
}: {
    selected: RosterStudentSummary | null;
    onSelect: (student: RosterStudentSummary) => void;
    onClear: () => void;
}) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<RosterStudentSummary[]>([]);
    const [searching, setSearching] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        const term = query.trim();
        if (selected || term.length < 2) {
            setResults([]);
            setError('');
            return;
        }

        let cancelled = false;
        const timer = setTimeout(async () => {
            setSearching(true);
            try {
                const data = await api.get<{ students: RosterStudentSummary[] }>(
                    '/api/institution/students',
                    { search: term },
                );
                if (cancelled) return;
                setResults(
                    data.students
                        .filter((student) => student.status !== 'deactivated')
                        .slice(0, MAX_RESULTS),
                );
                setError('');
            } catch (err) {
                if (cancelled) return;
                setResults([]);
                setError(err instanceof Error ? err.message : 'Could not search the roster');
            } finally {
                if (!cancelled) setSearching(false);
            }
        }, SEARCH_DELAY_MS);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [query, selected]);

    if (selected) {
        return (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-success/25 bg-success/8 p-3">
                <div className="flex min-w-0 items-center gap-2 text-sm">
                    <UserCheck className="h-4 w-4 shrink-0 text-success" />
                    <span className="min-w-0">
                        <span className="font-medium text-foreground">{selected.name}</span>{' '}
                        <span className="break-all text-muted-foreground">· {selected.email}</span>
                    </span>
                </div>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                        setQuery('');
                        onClear();
                    }}
                >
                    <X className="mr-1 h-4 w-4" />
                    Change student
                </Button>
            </div>
        );
    }

    const term = query.trim();

    return (
        <div>
            <Label htmlFor="rosterSearch">Find a student on your roster</Label>
            <div className="relative mt-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                    id="rosterSearch"
                    className="pl-9"
                    placeholder="Name, email, student ID or wallet"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    autoComplete="off"
                    aria-describedby="rosterSearch-hint"
                />
            </div>
            <p id="rosterSearch-hint" className="mt-1 text-xs text-muted-foreground">
                Picking a student fills in their details and links the credential to their
                dashboard. Not on the roster yet? Fill in the fields below and you can add them
                when you review.
            </p>

            {term.length >= 2 && (
                <div className="mt-2 rounded-lg border border-border" aria-live="polite">
                    {searching && results.length === 0 ? (
                        <p className="p-3 text-sm text-muted-foreground">Searching…</p>
                    ) : error ? (
                        <p className="p-3 text-sm text-destructive">{error}</p>
                    ) : results.length === 0 ? (
                        <p className="p-3 text-sm text-muted-foreground">
                            No student on your roster matches “{term}”.
                        </p>
                    ) : (
                        <ul className="divide-y divide-border">
                            {results.map((student) => (
                                <li key={student.id}>
                                    <button
                                        type="button"
                                        className="flex w-full flex-col items-start gap-0.5 p-3 text-left text-sm hover:bg-secondary/60 focus:bg-secondary/60 focus:outline-none"
                                        onClick={() => onSelect(student)}
                                    >
                                        <span className="font-medium text-foreground">
                                            {student.name}
                                        </span>
                                        <span className="break-all text-xs text-muted-foreground">
                                            {student.email} ·{' '}
                                            {student.walletAddress
                                                ? shortWallet(student.walletAddress)
                                                : 'no wallet on file'}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
}
