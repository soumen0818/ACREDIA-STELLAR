'use client';

import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/client/apiClient';

const TX_HASH_PATTERN = /^[a-fA-F0-9]{64}$/;

/**
 * Records an `authorize_issuer` transaction that was signed outside the app,
 * for example by the 2-of-3 owner signers with the Stellar CLI. The server
 * checks the transaction on-chain before it marks the institution verified.
 */
export function RecordAuthorizationForm({
    walletAddress,
    onRecorded,
}: {
    walletAddress: string;
    onRecorded: () => void;
}) {
    const [transactionHash, setTransactionHash] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const trimmed = transactionHash.trim();
    const valid = TX_HASH_PATTERN.test(trimmed);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!valid) {
            toast.error('Enter the 64-character transaction hash');
            return;
        }
        try {
            setSubmitting(true);
            await api.post('/api/admin/update-authorization', {
                walletAddress,
                transactionHash: trimmed,
            });
            toast.success('Authorization verified on-chain and recorded');
            setTransactionHash('');
            onRecorded();
        } catch (err) {
            // The server explains every refusal (wrong hash, wrong wallet, pending);
            // these are input mistakes, not exceptions worth reporting.
            toast.error(err instanceof Error ? err.message : 'Failed to record authorization');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <form
            onSubmit={handleSubmit}
            className="mt-6 space-y-3 rounded-lg border border-border bg-secondary/40 p-4"
        >
            <div>
                <p className="text-sm font-semibold text-foreground">Record on-chain authorization</p>
                <p className="mt-1 text-xs text-muted-foreground">
                    After the contract owner signs <span className="font-mono">authorize_issuer</span>{' '}
                    for this wallet, paste the transaction hash. Acredia checks it on-chain before
                    marking the institution verified.
                </p>
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="authorization-tx-hash">Transaction hash</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                        id="authorization-tx-hash"
                        value={transactionHash}
                        onChange={(e) => setTransactionHash(e.target.value)}
                        placeholder="64 hex characters"
                        autoComplete="off"
                        spellCheck={false}
                        className="font-mono text-xs"
                        aria-invalid={trimmed.length > 0 && !valid}
                    />
                    <Button type="submit" size="sm" disabled={submitting || !valid} className="shrink-0 gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {submitting ? 'Verifying…' : 'Verify and record'}
                    </Button>
                </div>
            </div>
        </form>
    );
}
