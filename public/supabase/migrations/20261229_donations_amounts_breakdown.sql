-- Add compatible amount breakdown fields without rewriting or deleting donations.
ALTER TABLE public.donations
  ADD COLUMN IF NOT EXISTS "montantBrut" double precision,
  ADD COLUMN IF NOT EXISTS "contributionPlateforme" double precision NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "frais" double precision NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "montantNet" double precision,
  ADD COLUMN IF NOT EXISTS "typePaiement" varchar(255),
  ADD COLUMN IF NOT EXISTS "payloadBrut" jsonb;
