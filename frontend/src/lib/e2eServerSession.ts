import 'server-only';

import { z } from 'zod';
import { isE2eBuild } from './e2e';

const sessionSchema = z.object({
    user: z.object({
        id: z.string().min(1),
        email: z.email(),
        user_metadata: z.record(z.string(), z.unknown()).optional(),
    }),
    institution: z.object({
        id: z.string(),
        name: z.string(),
        walletAddress: z.string().nullable(),
        status: z.string(),
    }).optional(),
    role: z.enum(['student', 'institution', 'admin', 'unknown', 'unprovisioned', 'loading']),
});

export type E2eServerSession = z.infer<typeof sessionSchema>;

type CookieReader = { get(name: string): { value: string } | undefined };

/** Accepts either `request.cookies` or the store from `await cookies()`. */
export function readE2eSession(cookies: CookieReader): E2eServerSession | null {
    // Keep the production condition inline so the compiler can remove the
    // entire cookie-reading branch even when this function has a caller.
    if (process.env.NODE_ENV === 'production' || !isE2eBuild()) return null;

    const value = cookies.get('acredia-e2e-session')?.value;
    if (!value) return null;

    // Next has already URL-decoded the cookie value.
    let session: unknown;
    try {
        session = JSON.parse(value);
    } catch {
        return null;
    }

    const parsed = sessionSchema.safeParse(session);
    return parsed.success ? parsed.data : null;
}
