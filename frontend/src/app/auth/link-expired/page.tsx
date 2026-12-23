import Link from 'next/link';

export default function ExpiredLinkPage() {
    return (
        <main className="mx-auto max-w-md space-y-4 px-6 py-24">
            <h1 className="text-2xl font-semibold">This link is invalid, expired or already used</h1>
            <p>Open the most recent email. If the link still fails, ask your administrator for a new invitation or request a password reset.</p>
            <Link className="underline" href="/auth/forgot-password">Request a password reset</Link>
        </main>
    );
}
