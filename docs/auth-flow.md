# Authentication, Sessions and Roles — Contributor Guide

> **Audience:** Developers contributing to the ACREDIA-STELLAR frontend.
> The decision behind this design is [ADR 0008](decisions/0008-cookie-sessions.md).
> Paths below are relative to `frontend/`.

---

## 1. Architecture Overview

Supabase Auth issues the identity. The session lives in a first-party cookie
written and read through `@supabase/ssr`. The server is the only place an
access decision is made.

```
Browser                                  Server
───────────────────────────────────────  ────────────────────────────────────────
lib/supabase.ts (createBrowserClient)    proxy.ts            refreshes the cookie,
  signIn / signOut / acceptEmailLink…                        no redirect, no decision
contexts/AuthContext.tsx (AuthProvider)  lib/supabaseServer.ts
  role for rendering only                  getServerSession()  cookie → Auth verify
lib/client/apiClient.ts                  lib/serverAuth.ts
  same-origin fetch, no auth header        require*Request()  same-origin + session + role
                                         lib/roleResolver.ts  shared role priority
```

| Module                              | Runs on | Purpose                                                            |
| ----------------------------------- | ------- | ------------------------------------------------------------------ |
| `src/lib/supabase.ts`               | Browser | Browser client, sign in/out, password reset, email-link handoff   |
| `src/lib/supabaseServer.ts`         | Server  | `createServerSupabaseClient()`, `getServerSession()`               |
| `src/lib/supabaseAuthCookies.ts`    | Both    | Cookie name (`sb-<project>-auth-token`), `hasSupabaseAuthCookie()` |
| `src/lib/serverAuth.ts`             | Server  | Route guards and `checkSameOrigin()`                               |
| `src/lib/roleResolver.ts`           | Both    | `resolveUserRole()` and its wrappers                               |
| `src/lib/client/apiClient.ts`       | Browser | `api.get/post/patch/delete/getBlob` for every API call             |
| `src/lib/authFlow.ts`               | Both    | `sanitizeAuthRedirect`, `buildAuthRedirect`, `buildAuthCallbackUrl` |
| `src/lib/e2eServerSession.ts`       | Server  | Test session cookie, non-production E2E builds only                |

---

## 2. The Session Cookie

- One cookie, `sb-<project-ref>-auth-token` (chunked by the SDK when large),
  holding the access and refresh tokens.
- `SameSite=Lax`, `Secure` in production, **not** `httpOnly`: the browser SDK
  reads it to run RLS queries and to refresh. ADR 0008 lists the `httpOnly`
  option as rejected for now.
- Sign-in (`signInWithPassword`) and sign-out set and clear it through the
  SDK. The browser also deletes this project's pre-migration `localStorage`
  keys on load and on sign-out.

### Where the session is read

1. **Proxy** (`src/proxy.ts`). For `/dashboard`, `/admin` and the API routes
   they call (`needsSessionRefresh`), it builds a server client over the
   request cookies, calls `auth.getSession()` so an expired token rotates,
   and copies the rotated cookie onto the response. It never redirects and
   never decides access.
2. **Console layout** (`src/app/(console)/layout.tsx`). Mounts `AuthProvider`,
   which resolves the role in the browser for rendering: navigation, the
   console skeleton, and sending a signed-out visitor to
   `/auth/login?next=<path>`. Nothing here protects data; a page that
   renders without it only shows empty shells, because every data call hits
   a guarded route or an RLS-protected table.
3. **API routes** (`src/lib/serverAuth.ts`). The guards below call
   `getServerSession()`, which reads the cookie and then verifies the token
   with `auth.getUser(access_token)`. The cookie supplies the token; only the
   Auth server supplies the identity. This is the security boundary.

### Same-origin rule

Cookies travel with every request, so every guard first runs
`checkSameOrigin(request)`: an `Origin` header that does not match the
deployment is rejected with `403` before the session is read. Browser bearer
tokens are **not** accepted (`tests/serverAuth.institution.test.ts`);
`/api/verify` keeps its own `x-api-key` for external verifiers, and cron routes
use `CRON_SECRET` server-to-server.

### Test session

In a non-production E2E build (`NEXT_PUBLIC_E2E=true`) `getServerSession()`
first looks for an `acredia-e2e-session` cookie carrying `{ user, role }`
(`src/lib/e2eServerSession.ts`, fixture in `tests/fixtures/e2eSessionCookie.ts`)
and returns it with `accessToken: null`, skipping Auth. In production the
cookie is ignored even with the flag set (`tests/supabaseServer.test.ts`).

---

## 3. Role Types and Resolution

Defined in `src/types/index.ts`:

```ts
export type AppRole = 'student' | 'institution' | 'admin';
export type RoleState = AppRole | 'unknown' | 'loading';
```

`resolveUserRole(client, user)` in `src/lib/roleResolver.ts` checks these
sources in order and stops at the first match:

| Priority | Source                            | Result                                                    |
| -------- | --------------------------------- | --------------------------------------------------------- |
| 1        | `profiles.role`                   | Validated against `{admin, institution, student}`          |
| 2        | active `institution_users` row    | `'institution'`                                           |
| 3        | `students` row                    | `'student'`                                               |
| 4        | nothing                           | `'unprovisioned'` for a signed-in user, `'unknown'` if none |

> [!IMPORTANT]
> `profiles.role` is the **only** trusted source for `'admin'`. A leftover
> `institutions` row does not re-grant issuer access to a user whose
> profile says `student` (`tests/serverAuth.institution.test.ts`).

Wrappers: `resolveUserRoleClient(client, user)` for `AuthProvider`, and
`resolveUserRoleServer(client, userId)` for routes, which fetches the user via
`auth.admin.getUserById()` first. Both sides share one resolver, so a role
check can never drift between browser and server.

---

## 4. API Route Guards

Every route under `src/app/api/` that reads or changes user data starts with
one of these. Each returns `{ ok: true, ... }` or
`{ ok: false, status, error }`; reply with the status and the `{ success,
error }` envelope.

| Guard                               | Checks                                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `requireAuthenticatedRequest(req)`  | same origin → auth cookie present → `getServerSession()` verified. Returns `userId`, `user`, `accessToken` |
| `requireAdminRequest(req)`          | the above → service-role env present → email in `ADMIN_EMAIL_ALLOWLIST` → resolved role `'admin'`        |
| `requireInstitutionRequest(req)`    | the above → resolved role `'institution'`. Returns `institutionId` and `memberRole` (nullable)           |

`requireInstitutionRequest` prefers the service-role client; without
`SUPABASE_SERVICE_ROLE_KEY` it falls back to a client scoped to the caller's own
session token, where the "view own data" RLS policies still expose the rows the
resolver needs. `verifySession(req)` wraps the first guard and returns `null`
on failure for routes that only need "who is this".

```ts
export async function POST(request: NextRequest) {
    const auth = await requireInstitutionRequest(request);
    if (!auth.ok) {
        return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    // auth.userId, auth.institutionId
}
```

Routes without a guard are public by design: `/api/verify/*`, `/api/share/*`,
`/api/claim/*`, `/api/contact`, `/api/health`, `/api/issuers`, and the cron
routes authenticated by `CRON_SECRET`.

---

## 5. Browser Data Calls

Use `api` from `src/lib/client/apiClient.ts` for every call to an API route:

```ts
import { api, ApiAuthError } from '@/lib/client/apiClient';

const { data } = await api.get<{ success: true; data: Row[] }>('/api/institution/students', { page: 1 });
await api.post('/api/institution/credentials/confirm', { tokenId, txHash });
```

It sends `credentials: 'same-origin'` and **no** `Authorization` header. On a
`401` it calls `supabase.auth.refreshSession()` once, which rotates the
cookie, and retries; a second `401` throws `ApiAuthError`, any other failure
throws `ApiError` with the route's `error` and `code`. Do not hand-roll
`fetch` with a session token: there is no token to attach, and the retry and
envelope handling live in one place.

Direct Supabase queries from the browser (`supabase.from(...)`) stay under RLS
and are read-only for `credentials`; issuance and revocation are confirmed
through `/api/institution/credentials/confirm` and `/revoke`.

---

## 6. Client-Side State

`useAuth()` from `src/contexts/AuthContext.tsx` returns `{ user, userRole,
loading, signOut }`. `AuthProvider` reads the cookie session with
`safeGetSession()`, resolves the role through `createRoleSession`
(`src/lib/authSession.ts`), and follows `onAuthStateChange`.

```tsx
const { user, userRole, loading } = useAuth();
if (loading) return <ConsoleSkeleton />;
```

`ProtectedRoute` (same file) wraps the dashboard and admin layouts and a few
pages. It renders a skeleton while the role loads and uses `router.push` to
send signed-out or wrong-role visitors to `/auth/login?next=` or
`/dashboard`. It is a rendering aid, not access control: every privileged
action is re-checked by a route guard. The review's Phase 2 still lists
replacing it with a proxy redirect and a server layout; until then, new
console pages under `(console)/dashboard` or `(console)/admin` need no wrapper
of their own, the segment layout already has one.

---

## 7. Sign-in and Email-Link Callbacks

There is no self-service signup (Issue #239). Accounts are provisioned by an
admin (institutions) or by an institution (students), and the user first signs
in through an email link.

```
admin/institution route ──generateLink / inviteUserByEmail──▶ email
                                                               │
   redirectTo = ${origin}/auth/accept-invite?next=/dashboard   │
             or ${origin}/auth/reset-password?next=/dashboard  ▼
browser opens link ──▶ acceptEmailLinkSession() ──▶ setSession() ──▶ cookie
                        (reads #access_token / #refresh_token,
                         strips the hash; PKCE links go through the SDK)
accept-invite page ──onAuthStateChange(PASSWORD_RECOVERY | SIGNED_IN)──▶ set password
                   ──api.post('/api/auth/accept-invite')──▶ membership activated
```

- `acceptEmailLinkSession()` (`src/lib/supabase.ts`) runs on
  `/auth/accept-invite`, `/auth/reset-password` and `/auth/login`. It handles
  implicit-flow links (admin-issued `generateLink` and pre-migration recovery
  links) by reading the tokens from the URL hash and calling `setSession`;
  browser-initiated recovery links use the SDK's PKCE exchange.
- The accept-invite and reset-password pages wait up to 1.5 s for a session
  via `onAuthStateChange` or `safeGetSession()`, then show "link expired" if
  none arrives.
- `POST /api/auth/accept-invite` runs behind `requireAuthenticatedRequest` and
  activates the **caller's** pending `institution_users` row; the membership
  comes from the verified session, never from the body.
- Redirect targets pass through `sanitizeAuthRedirect()`: same-origin paths
  from the allowed list only, otherwise `/dashboard`.
- Password sign-in (`/auth/login`) calls `signInWithPassword`, then
  `router.push(next)`. A visitor who already has a session is sent on at once.

---

## 8. Admin Provisioning

> [!CAUTION]
> Admin accounts can never be self-created. `profiles.role`, writable only by
> trusted server-side processes, is the sole source of `'admin'`.

1. Create the user in Supabase Auth (Dashboard or admin API).
2. `UPDATE profiles SET role = 'admin' WHERE id = '<user-uuid>';`
3. Add the email to `ADMIN_EMAIL_ALLOWLIST` and redeploy.

Both the profile role **and** the allowlist must match for
`requireAdminRequest()` to succeed.

---

## 9. Common Pitfalls

- **Trusting `user_metadata.role`.** It is user-controlled. Use the resolved
  role from `useAuth()` or a route guard.
- **Attaching a bearer token in the browser.** Routes reject it. Use
  `apiClient`; the cookie carries the session.
- **A guarded route without `checkSameOrigin`.** All three guards include it;
  do not bypass them with a custom cookie read.
- **Treating `ProtectedRoute` or `AuthProvider` as security.** They shape the
  UI. Data is protected by the route guards and RLS.
- **Forgetting `loading`.** On first render `userRole` is `'loading'`; branch
  on `loading` before branching on the role.
- **`getSession()` in the browser.** Use `safeGetSession()`, which handles
  invalid refresh tokens. On the server use `getServerSession()`, which
  verifies the identity with Auth.
- **Honouring the E2E cookie outside an E2E build.** `readE2eSession` returns
  `null` in production and when `NEXT_PUBLIC_E2E` is unset; keep it that way.

---

## 10. Cheat Sheet

| Need                                   | Use                                                   |
| -------------------------------------- | ----------------------------------------------------- |
| Current user and role in a component   | `useAuth()`                                           |
| Call an API route from the browser     | `api.*` from `@/lib/client/apiClient`                 |
| Any signed-in user, in a route         | `requireAuthenticatedRequest(request)`                |
| Admin only, in a route                 | `requireAdminRequest(request)`                        |
| Issuer only, in a route                | `requireInstitutionRequest(request)`                  |
| Verified session in a server component | `getServerSession()` from `@/lib/supabaseServer`      |
| Role from a user id, on the server     | `resolveUserRoleServer(serviceClient, userId)`        |
| Safe `next=` redirect                  | `sanitizeAuthRedirect(next)` from `@/lib/authFlow`    |
| Signed-in server in Playwright         | `acredia-e2e-session` cookie, `tests/playwright/e2e-support.ts` |
