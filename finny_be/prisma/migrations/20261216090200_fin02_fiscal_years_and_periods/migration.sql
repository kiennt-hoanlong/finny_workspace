-- CreateEnum
CREATE TYPE "LockStatus" AS ENUM ('OPEN', 'LOCKED');

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "firstPeriodStart" DATE;

-- CreateTable
CREATE TABLE "fiscal_years" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" "LockStatus" NOT NULL DEFAULT 'OPEN',
    "taxNoticeNo" VARCHAR(50),
    "taxNoticeDate" DATE,
    "taxNoticeFileId" TEXT,
    "fsIssuedOn" DATE,
    "fsFileId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fiscal_years_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounting_periods" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "fiscalYearId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" "LockStatus" NOT NULL DEFAULT 'OPEN',
    "isPreLocked" BOOLEAN NOT NULL DEFAULT false,
    "lockedById" TEXT,
    "lockedAt" TIMESTAMP(3),
    "ledgerHash" CHAR(64),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accounting_periods_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "fiscal_years_companyId_year_key" ON "fiscal_years"("companyId", "year");

-- CreateIndex
CREATE UNIQUE INDEX "fiscal_years_companyId_id_key" ON "fiscal_years"("companyId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "accounting_periods_fiscalYearId_number_key" ON "accounting_periods"("fiscalYearId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "accounting_periods_companyId_startDate_key" ON "accounting_periods"("companyId", "startDate");

-- AddForeignKey
ALTER TABLE "fiscal_years" ADD CONSTRAINT "fiscal_years_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fiscal_years" ADD CONSTRAINT "fiscal_years_taxNoticeFileId_fkey" FOREIGN KEY ("taxNoticeFileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fiscal_years" ADD CONSTRAINT "fiscal_years_fsFileId_fkey" FOREIGN KEY ("fsFileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_companyId_fiscalYearId_fkey" FOREIGN KEY ("companyId", "fiscalYearId") REFERENCES "fiscal_years"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_lockedById_fkey" FOREIGN KEY ("lockedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

ALTER TABLE "fiscal_years" ADD CONSTRAINT "fiscal_years_dates_check" CHECK ("endDate" > "startDate");

ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_dates_check"
    CHECK ("endDate" >= "startDate" AND "number" >= 1);
-- Who locked and when go together, only on a locked period; a pre-locked period is always locked.
ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_locked_check"
    CHECK (("lockedById" IS NULL) = ("lockedAt" IS NULL)
        AND ("status" = 'LOCKED' OR "lockedAt" IS NULL)
        AND (NOT "isPreLocked" OR "status" = 'LOCKED'));
