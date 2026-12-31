-- =====================================================================
-- A student can be on more than one institution's roster.
--
-- students.email and students.wallet_address were UNIQUE across all of
-- Acredia, so a person could be on only one roster. A second institution
-- could not add a student the first one already had: its credentials for
-- them reached no dashboard, and the refusal ("a student with this email
-- already exists") told it the email was registered with someone else.
--
-- Decision (2026-12-30): a roster entry is an institution's record of a
-- student. Email, wallet and account are unique within an institution, not
-- across Acredia. One account can hold entries at several institutions and
-- sees the credentials issued against each of them.
--
-- Rows with no institution (created by a wallet claim for a wallet no
-- institution had on its roster) keep one row per wallet and per email.
--
-- Existing data already satisfies every new index: each one is narrower
-- than the global constraint it replaces.
-- =====================================================================

BEGIN;

-- Drop the global UNIQUE constraints. Found by what they cover rather than by
-- name, so this works whatever the constraint was called when it was created.
DO $$
DECLARE
    v_conname text;
BEGIN
    FOR v_conname IN
        SELECT c.conname
        FROM pg_constraint c
        JOIN pg_attribute a
          ON a.attrelid = c.conrelid
         AND a.attnum = ANY (c.conkey)
        WHERE c.conrelid = 'public.students'::regclass
          AND c.contype = 'u'
          AND array_length(c.conkey, 1) = 1
          AND a.attname IN ('email', 'wallet_address')
    LOOP
        EXECUTE format('ALTER TABLE public.students DROP CONSTRAINT %I', v_conname);
    END LOOP;
END;
$$;

-- Within an institution: one entry per email, per wallet and per account.
CREATE UNIQUE INDEX IF NOT EXISTS idx_students_institution_email
    ON public.students (institution_id, email)
    WHERE institution_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_students_institution_wallet
    ON public.students (institution_id, wallet_address)
    WHERE institution_id IS NOT NULL AND wallet_address IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_students_institution_account
    ON public.students (institution_id, auth_user_id)
    WHERE institution_id IS NOT NULL AND auth_user_id IS NOT NULL;

-- Claim-created entries with no institution: still one per wallet and email.
CREATE UNIQUE INDEX IF NOT EXISTS idx_students_unaffiliated_wallet
    ON public.students (wallet_address)
    WHERE institution_id IS NULL AND wallet_address IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_students_unaffiliated_email
    ON public.students (email)
    WHERE institution_id IS NULL;

-- Sign-in links an account to every entry carrying its email.
CREATE INDEX IF NOT EXISTS idx_students_email
    ON public.students (email);

COMMENT ON COLUMN public.students.email IS
    'Unique within an institution, not across Acredia: one person can be on several rosters.';
COMMENT ON COLUMN public.students.wallet_address IS
    'Unique within an institution, not across Acredia: one wallet can be on several rosters.';

COMMIT;
