-- The daily jobs of the system (FIN-03 "Hệ thống tự làm": the duplicate scan at 01:00, the code
-- change reminder at 08:00). A new table: the previous backend does not read it.

-- CreateTable
CREATE TABLE "scheduled_jobs" (
    "name" TEXT NOT NULL,
    "scheduledFor" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "scheduled_jobs_pkey" PRIMARY KEY ("name")
);
