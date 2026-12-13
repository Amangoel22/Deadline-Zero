BEGIN;
-- Abort on ambiguous legacy email identities or mismatched task owners.
UPDATE "User" SET email=lower(trim(email));
-- DropForeignKey
ALTER TABLE "Mission" DROP CONSTRAINT "Mission_taskId_fkey";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "password",
ADD COLUMN     "passwordHash" TEXT,
ADD COLUMN     "resetHash" TEXT,
ADD COLUMN     "resetUntil" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "completedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Session" (
    "digest" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("digest")
);

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "User_resetHash_key" ON "User"("resetHash");

-- CreateIndex
CREATE INDEX "Task_userId_createdAt_idx" ON "Task"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Task_id_userId_key" ON "Task"("id", "userId");

-- CreateIndex
CREATE INDEX "Mission_userId_status_idx" ON "Mission"("userId", "status");

-- AddForeignKey
ALTER TABLE "Mission" ADD CONSTRAINT "Mission_taskId_userId_fkey" FOREIGN KEY ("taskId", "userId") REFERENCES "Task"("id", "userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Retain the latest active mission only. Older active records never had a finish time.
WITH ranked AS (
 SELECT id, row_number() OVER (PARTITION BY "userId" ORDER BY "createdAt" DESC,id) AS n
 FROM "Mission" WHERE status='ACTIVE'
)
UPDATE "Mission" SET status='INTERRUPTED' WHERE id IN (SELECT id FROM ranked WHERE n>1);
CREATE UNIQUE INDEX "one_active_mission" ON "Mission" ("userId") WHERE status='ACTIVE';
UPDATE "Task" SET "completedAt"="updatedAt" WHERE status='COMPLETED';
COMMIT;
