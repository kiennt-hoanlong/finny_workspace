-- FIN-13: the turnover kept per period for each account and each party, the runs that compare it
-- with the ledger and what they find, and the runs that check the checksums and the entry numbers
-- (data design 3.9 to 3.13). Additive only: seven new tables.

-- CreateEnum
CREATE TYPE "ReconciliationRunKind" AS ENUM ('NIGHTLY', 'PERIOD_LOCK', 'RECALCULATION');

-- CreateEnum
CREATE TYPE "ReconciliationRunStatus" AS ENUM ('RUNNING', 'DONE', 'FAILED');

-- CreateEnum
CREATE TYPE "DiscrepancyStatus" AS ENUM ('OPEN', 'RESOLVED');

-- CreateEnum
CREATE TYPE "DiscrepancyResolution" AS ENUM ('MANUAL', 'RECALCULATION', 'AUTO');

-- CreateEnum
CREATE TYPE "LedgerCheckType" AS ENUM ('ENTRY_CHECKSUM', 'PERIOD_CHECKSUM', 'NUMBER_GAP');

-- CreateEnum
CREATE TYPE "LedgerIntegrityRunKind" AS ENUM ('NIGHTLY', 'MANUAL');

-- CreateTable
CREATE TABLE "account_balances" (
    "companyId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "currencyCode" CHAR(3) NOT NULL,
    "debit" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "credit" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "foreignDebit" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "foreignCredit" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_balances_pkey" PRIMARY KEY ("companyId","periodId","accountId","currencyCode")
);

-- CreateTable
CREATE TABLE "account_party_balances" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "currencyCode" CHAR(3) NOT NULL,
    "partnerId" TEXT,
    "employeeId" TEXT,
    "partyKey" VARCHAR(40) NOT NULL,
    "debit" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "credit" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "foreignDebit" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "foreignCredit" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_party_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "balance_reconciliation_runs" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "kind" "ReconciliationRunKind" NOT NULL,
    "status" "ReconciliationRunStatus" NOT NULL,
    "scheduledFor" DATE,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "heartbeatAt" TIMESTAMP(3),
    "discrepancyCount" INTEGER NOT NULL DEFAULT 0,
    "periodId" TEXT,
    "triggeredById" TEXT,
    "note" VARCHAR(500),
    "errorMessage" TEXT,

    CONSTRAINT "balance_reconciliation_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "balance_discrepancies" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "partnerId" TEXT,
    "employeeId" TEXT,
    "partyKey" VARCHAR(40) NOT NULL,
    "mismatchedFields" TEXT[],
    "storedDebit" DECIMAL(18,0) NOT NULL,
    "recomputedDebit" DECIMAL(18,0) NOT NULL,
    "storedCredit" DECIMAL(18,0) NOT NULL,
    "recomputedCredit" DECIMAL(18,0) NOT NULL,
    "storedClosing" DECIMAL(18,0) NOT NULL,
    "recomputedClosing" DECIMAL(18,0) NOT NULL,
    "foreignDetail" JSONB,
    "status" "DiscrepancyStatus" NOT NULL,
    "resolution" "DiscrepancyResolution",
    "note" VARCHAR(500),
    "resolvedById" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "closedByRunId" TEXT,

    CONSTRAINT "balance_discrepancies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "balance_discrepancy_attachments" (
    "id" TEXT NOT NULL,
    "discrepancyId" TEXT NOT NULL,
    "storedFileId" TEXT NOT NULL,
    "attachedById" TEXT NOT NULL,
    "attachedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "balance_discrepancy_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_integrity_runs" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "kind" "LedgerIntegrityRunKind" NOT NULL,
    "periodId" TEXT,
    "triggeredById" TEXT,
    "scheduledFor" DATE,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),
    "heartbeatAt" TIMESTAMP(3) NOT NULL,
    "status" "ReconciliationRunStatus" NOT NULL,
    "entriesChecked" INTEGER NOT NULL DEFAULT 0,
    "periodsChecked" INTEGER NOT NULL DEFAULT 0,
    "findingCount" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,

    CONSTRAINT "ledger_integrity_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_integrity_findings" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "checkType" "LedgerCheckType" NOT NULL,
    "journalEntryId" TEXT,
    "periodId" TEXT,
    "fiscalYearId" TEXT,
    "missingSeq" INTEGER,
    "storedValue" VARCHAR(64),
    "computedValue" VARCHAR(64),
    "incidentId" TEXT,

    CONSTRAINT "ledger_integrity_findings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "account_balances_companyId_accountId_periodId_idx" ON "account_balances"("companyId", "accountId", "periodId");

-- CreateIndex
CREATE INDEX "account_party_balances_companyId_accountId_periodId_idx" ON "account_party_balances"("companyId", "accountId", "periodId");

-- CreateIndex
CREATE UNIQUE INDEX "account_party_balances_party_key" ON "account_party_balances"("companyId", "periodId", "accountId", "currencyCode", "partyKey");

-- CreateIndex
CREATE INDEX "balance_reconciliation_runs_companyId_startedAt_idx" ON "balance_reconciliation_runs"("companyId", "startedAt" DESC);

-- CreateIndex
CREATE INDEX "balance_discrepancies_companyId_status_periodId_accountId_idx" ON "balance_discrepancies"("companyId", "status", "periodId", "accountId");

-- CreateIndex
CREATE UNIQUE INDEX "balance_discrepancies_runId_periodId_accountId_partyKey_key" ON "balance_discrepancies"("runId", "periodId", "accountId", "partyKey");

-- CreateIndex
CREATE UNIQUE INDEX "balance_discrepancy_attachments_discrepancyId_storedFileId_key" ON "balance_discrepancy_attachments"("discrepancyId", "storedFileId");

-- AddForeignKey
ALTER TABLE "account_balances" ADD CONSTRAINT "account_balances_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_balances" ADD CONSTRAINT "account_balances_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "accounting_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_balances" ADD CONSTRAINT "account_balances_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_balances" ADD CONSTRAINT "account_balances_currencyCode_fkey" FOREIGN KEY ("currencyCode") REFERENCES "currencies"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_party_balances" ADD CONSTRAINT "account_party_balances_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_party_balances" ADD CONSTRAINT "account_party_balances_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "accounting_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_party_balances" ADD CONSTRAINT "account_party_balances_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_party_balances" ADD CONSTRAINT "account_party_balances_currencyCode_fkey" FOREIGN KEY ("currencyCode") REFERENCES "currencies"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_party_balances" ADD CONSTRAINT "account_party_balances_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_party_balances" ADD CONSTRAINT "account_party_balances_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_reconciliation_runs" ADD CONSTRAINT "balance_reconciliation_runs_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_reconciliation_runs" ADD CONSTRAINT "balance_reconciliation_runs_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "accounting_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_reconciliation_runs" ADD CONSTRAINT "balance_reconciliation_runs_triggeredById_fkey" FOREIGN KEY ("triggeredById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_discrepancies" ADD CONSTRAINT "balance_discrepancies_runId_fkey" FOREIGN KEY ("runId") REFERENCES "balance_reconciliation_runs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_discrepancies" ADD CONSTRAINT "balance_discrepancies_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_discrepancies" ADD CONSTRAINT "balance_discrepancies_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "accounting_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_discrepancies" ADD CONSTRAINT "balance_discrepancies_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_discrepancies" ADD CONSTRAINT "balance_discrepancies_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_discrepancies" ADD CONSTRAINT "balance_discrepancies_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_discrepancies" ADD CONSTRAINT "balance_discrepancies_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_discrepancies" ADD CONSTRAINT "balance_discrepancies_closedByRunId_fkey" FOREIGN KEY ("closedByRunId") REFERENCES "balance_reconciliation_runs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_discrepancy_attachments" ADD CONSTRAINT "balance_discrepancy_attachments_discrepancyId_fkey" FOREIGN KEY ("discrepancyId") REFERENCES "balance_discrepancies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_discrepancy_attachments" ADD CONSTRAINT "balance_discrepancy_attachments_storedFileId_fkey" FOREIGN KEY ("storedFileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_discrepancy_attachments" ADD CONSTRAINT "balance_discrepancy_attachments_attachedById_fkey" FOREIGN KEY ("attachedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_integrity_runs" ADD CONSTRAINT "ledger_integrity_runs_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_integrity_runs" ADD CONSTRAINT "ledger_integrity_runs_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "accounting_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_integrity_runs" ADD CONSTRAINT "ledger_integrity_runs_triggeredById_fkey" FOREIGN KEY ("triggeredById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_integrity_findings" ADD CONSTRAINT "ledger_integrity_findings_runId_fkey" FOREIGN KEY ("runId") REFERENCES "ledger_integrity_runs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_integrity_findings" ADD CONSTRAINT "ledger_integrity_findings_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_integrity_findings" ADD CONSTRAINT "ledger_integrity_findings_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "journal_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_integrity_findings" ADD CONSTRAINT "ledger_integrity_findings_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "accounting_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_integrity_findings" ADD CONSTRAINT "ledger_integrity_findings_fiscalYearId_fkey" FOREIGN KEY ("fiscalYearId") REFERENCES "fiscal_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

-- A row is of a partner or of an employee, never of both and never of nobody (QT-35).
ALTER TABLE "account_party_balances" ADD CONSTRAINT "account_party_balances_one_party_check"
    CHECK (num_nonnulls("partnerId", "employeeId") = 1);

-- `partyKey` repeats the party so that the unique index has no NULL in it; it must say the same.
ALTER TABLE "account_party_balances" ADD CONSTRAINT "account_party_balances_partyKey_check"
    CHECK ("partyKey" = CASE
        WHEN "partnerId" IS NOT NULL THEN 'P:' || "partnerId"
        ELSE 'E:' || "employeeId"
        END);

-- UC 4.13: a company has one recalculation of its balances running at a time. The second request
-- hits this index and is answered with the run that is going on.
CREATE UNIQUE INDEX "balance_reconciliation_runs_running_recalculation_key"
    ON "balance_reconciliation_runs" ("companyId")
    WHERE "kind" = 'RECALCULATION' AND "status" = 'RUNNING';

-- One nightly run per company and day: a run made up after a missed night does not add a second.
CREATE UNIQUE INDEX "balance_reconciliation_runs_nightly_key"
    ON "balance_reconciliation_runs" ("companyId", "scheduledFor")
    WHERE "kind" = 'NIGHTLY';

-- How and when a line was resolved go with the status RESOLVED, and with no other (QT-58).
ALTER TABLE "balance_discrepancies" ADD CONSTRAINT "balance_discrepancies_resolved_check"
    CHECK (("status" = 'RESOLVED') = ("resolution" IS NOT NULL)
        AND ("status" = 'RESOLVED') = ("resolvedAt" IS NOT NULL));
