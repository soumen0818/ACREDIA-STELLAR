# 0008 — Cookie sessions, read on the server

**Status:** Accepted
**Date:** 2026-12-21
**Issues:** #367, #368 (Phase 2 of the [2026-10-29 review](../reviews/2026-10-29-codebase-review.md), §4.4 and §6.3)

## Context

Until Phase 2 the browser held the Supabase session in `localStorage`, and
every console data call read it with `safeGetSession()` and sent
`Authorization: Bearer <access_token>` to an API route. That pattern was
hand-rolled in 14 files, the server could not refresh an expired token, and
server components could not see who was signed in at all. Role resolution ran
only in the browser, so every console page had to be wrapped in a client-side
guard.

## Decision

The Supabase session lives in cookies, written and read through
`@supabase/ssr`.

- **Cookie shape.** The browser client (`frontend/src/lib/supabase.ts`,
  `createBrowserClient`) and the server client
  (`frontend/src/lib/supabaseServer.ts`, `createServerSupabaseClient`) share
  the `sb-<project>-auth-token` cookie. It is `SameSite=Lax`, `Secure` in
  production, and not `httpOnly`: the browser SDK still reads it for RLS
  queries and refreshes.
- **Where the session is read.**
  - The proxy (`frontend/src/proxy.ts`) refreshes the session on console
    pages and on the API routes they call, and copies rotated cookies onto
    the response. It makes no access decision and does not redirect.
  - The console layout (`frontend/src/app/(console)/layout.tsx`) mounts
    `AuthProvider`, which resolves the role for rendering only (navigation,
    skeletons, redirects to `/auth/login?next=`). It is UX, not security.
  - API routes call a guard from `frontend/src/lib/serverAuth.ts`
    (`requireAuthenticatedRequest`, `requireAdminRequest`,
    `requireInstitutionRequest`). Each guard reads the cookie through
    `getServerSession()`, which verifies the token with
    `auth.getUser(access_token)`: the cookie supplies the token, only the
    Auth server supplies the identity. This is the security boundary.
- **Same-origin rule.** Because cookies are sent automatically, every guard
  first runs `checkSameOrigin(request)` and rejects a request whose `Origin`
  does not match the deployment with `403`, before touching the session.
  Browser bearer tokens are not accepted; `/api/verify` keeps its own
  `x-api-key`. Browser code calls routes through
  `frontend/src/lib/client/apiClient.ts`, which sends no auth header and
  retries once after a `401` by refreshing the session.
- **Test session.** Outside production, an E2E build (`NEXT_PUBLIC_E2E`)
  accepts an `acredia-e2e-session` cookie carrying a user and role, read by
  `frontend/src/lib/e2eServerSession.ts` before any Supabase call. In
  production the cookie is ignored even with the flag set
  (`tests/supabaseServer.test.ts`).

## Alternatives considered

**Keep `localStorage` tokens and bearer headers.** Rejected: the server can
never refresh or read the session, so server components and the proxy stay
blind, and the header has to be hand-attached to every fetch.

**`httpOnly` session cookie with the browser SDK disabled.** Rejected for now:
console pages still query Supabase directly under RLS and rely on the SDK's
refresh. Revisit when every browser data call goes through an API route.

**Accept both cookie and bearer during a transition.** Rejected in #367: two
credentials on one route doubles the CSRF surface, and the only bearer caller
left was the browser itself.

## Consequences

- API routes are CSRF-sensitive and must stay behind `checkSameOrigin`.
- `ProtectedRoute` and browser-side role resolution remain in the code as a
  rendering aid; the Phase 2 items that replace them with a proxy redirect
  and a server layout are still open in the review's §10.
- E2E tests get a signed-in server without an Auth round trip, so the test
  cookie must never be honoured in production.
