-- Seed data for local development (`supabase start` / `supabase db reset`).
--
-- This file deliberately creates no people, institutions or credentials.
-- Every Acredia record is tied to something fake rows cannot provide: a real
-- Supabase Auth user, a real Stellar wallet, and an `issue_credential`
-- transaction on the contract that verification reads back from the ledger.
-- The previous seed inserted placeholder rows (non-UUID ids, dropped columns,
-- `G...DUMMY` wallets) and failed, which stopped `supabase start` entirely.
--
-- Create local data through the app instead:
--
--   1. Admin: create a user in Supabase Studio (Authentication → Add user),
--      then run, with that user's id:
--          UPDATE public.profiles SET role = 'admin' WHERE id = '<user-uuid>';
--      and put the same email in ADMIN_EMAIL_ALLOWLIST in frontend/.env.local.
--      Sign in at /auth/admin-login.
--   2. Institution: Admin → Institutions → Add institution. Copy the invite
--      link from the dialog (local email lands in Mailpit at the
--      [local_smtp] port in config.toml) and open it to set a password.
--   3. On-chain authorization: sign `authorize_issuer` for the institution's
--      wallet (docs/deployments/2026-10-30-testnet-redeploy.md §3), then paste
--      the transaction hash under the institution's "Record on-chain
--      authorization".
--   4. Students and credentials: the institution adds students in Students,
--      invites them, and issues from Issue credential with a funded testnet
--      wallet (Albedo works in any browser).
--
-- See docs/auth-flow.md §8 for admin provisioning.

-- The indexer resumes from this ledger; 0 means "start from the beginning".
INSERT INTO public.indexer_state (id, last_ledger)
VALUES ('main', 0)
ON CONFLICT (id) DO NOTHING;
