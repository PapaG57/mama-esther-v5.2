-- Preserve the existing donations rows and add optional financial breakdown fields.
-- NULL means the value was not supplied or cannot be reliably derived from legacy data.
ALTER TABLE public.donations
  ADD COLUMN IF NOT EXISTS "montantBrutCents" bigint,
  ADD COLUMN IF NOT EXISTS "contributionCents" bigint,
  ADD COLUMN IF NOT EXISTS "fraisCents" bigint,
  ADD COLUMN IF NOT EXISTS "montantNetCents" bigint;
