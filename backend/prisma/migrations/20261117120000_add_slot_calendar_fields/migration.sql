-- Add calendar fields to Slot
ALTER TABLE "Slot"
  ADD COLUMN "category" TEXT NOT NULL DEFAULT 'General',
  ADD COLUMN "start_at" TIMESTAMP(3),
  ADD COLUMN "end_at" TIMESTAMP(3);

-- Existing rows use expiry time as both the start and end time.
UPDATE "Slot"
SET "start_at" = "expires_at",
    "end_at" = "expires_at"
WHERE "start_at" IS NULL OR "end_at" IS NULL;

ALTER TABLE "Slot"
  ALTER COLUMN "start_at" SET NOT NULL,
  ALTER COLUMN "end_at" SET NOT NULL;
