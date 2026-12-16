-- CreateEnum
CREATE TYPE "PeriodLockAction" AS ENUM ('LOCK', 'REOPEN', 'REBASELINE');

-- CreateTable
CREATE TABLE "period_lock_events" (
    "id" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "action" "PeriodLockAction" NOT NULL,
    "actorId" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ledgerHash" CHAR(64),
    "unclassifiedCashCount" INTEGER NOT NULL DEFAULT 0,
    "unclassifiedCashTotal" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "reason" VARCHAR(1000),

    CONSTRAINT "period_lock_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "period_lock_events_periodId_occurredAt_idx" ON "period_lock_events"("periodId", "occurredAt");

-- AddForeignKey
ALTER TABLE "period_lock_events" ADD CONSTRAINT "period_lock_events_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "accounting_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "period_lock_events" ADD CONSTRAINT "period_lock_events_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

-- A reopening always gives its reason.
ALTER TABLE "period_lock_events" ADD CONSTRAINT "period_lock_events_reason_check"
    CHECK (("action" <> 'REOPEN' OR "reason" IS NOT NULL) AND "unclassifiedCashCount" >= 0);
