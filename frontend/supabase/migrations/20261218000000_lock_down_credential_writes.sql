-- Apply after server-side issuance and revocation confirmation are deployed
-- and issuance has been verified in production (#346, #347).
BEGIN;

DROP POLICY IF EXISTS "Institutions can insert credentials" ON public.credentials;
DROP POLICY IF EXISTS "Institutions can update own credentials" ON public.credentials;

-- Supabase grants these by default. TRUNCATE is outside RLS.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.credentials FROM anon, authenticated;

COMMIT;
