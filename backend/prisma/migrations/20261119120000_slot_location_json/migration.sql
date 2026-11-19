ALTER TABLE "Slot"
  RENAME COLUMN "location" TO "location_name";

ALTER TABLE "Slot"
  ADD COLUMN "location_x" DOUBLE PRECISION,
  ADD COLUMN "location_y" DOUBLE PRECISION;
