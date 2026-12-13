ALTER TABLE "Task" ADD COLUMN "fixedDate" BOOLEAN NOT NULL DEFAULT false;
-- Preserve dates selected before automatic planning was introduced.
UPDATE "Task" SET "fixedDate" = true WHERE "plannedFor" IS NOT NULL;
