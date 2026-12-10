-- CreateTable
CREATE TABLE "login_failure_counters" (
    "emailHash" CHAR(64) NOT NULL,
    "ip" INET NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "login_failure_counters_pkey" PRIMARY KEY ("emailHash","ip")
);
