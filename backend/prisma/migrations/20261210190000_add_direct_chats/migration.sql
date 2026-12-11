ALTER TABLE "GroupChat"
  ALTER COLUMN "slot_id" DROP NOT NULL,
  ADD COLUMN "direct_key" TEXT;

CREATE UNIQUE INDEX "GroupChat_direct_key_key" ON "GroupChat"("direct_key");
