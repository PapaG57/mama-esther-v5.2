-- Add structured annual allocations without altering or removing existing free-text content.
ALTER TABLE public.donation_allocations
  ADD COLUMN IF NOT EXISTS allocations jsonb NOT NULL DEFAULT '[]'::jsonb;
