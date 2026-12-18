-- FIN-13: the statistics behind the posting suggestions, the catch-up payroll imports and the
-- exports to MISA (data design 3.14 to 3.16). Additive only: five new tables, the foreign key of
-- `journal_entries.payrollImportId` (a column nothing fills yet) and the extension `pg_trgm`.

-- CreateEnum
CREATE TYPE "PayrollImportStatus" AS ENUM ('DRAFT', 'POSTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MisaExportSheet" AS ENUM ('MAIN', 'MANUAL', 'COMPARE_ONLY');

-- CreateTable
CREATE TABLE "posting_suggestion_stats" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "normalizedDescription" VARCHAR(255) NOT NULL,
    "partnerId" TEXT,
    "expenseItemId" TEXT,
    "dimensionKey" VARCHAR(80) NOT NULL,
    "debitAccountId" TEXT NOT NULL,
    "creditAccountId" TEXT NOT NULL,
    "useCount" INTEGER NOT NULL,
    "lastUsedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "posting_suggestion_stats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_imports" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "salaryMonth" DATE NOT NULL,
    "status" "PayrollImportStatus" NOT NULL,
    "storedFileId" TEXT NOT NULL,
    "rowCount" INTEGER NOT NULL,
    "employeeCount" INTEGER NOT NULL,
    "columnTotals" JSONB NOT NULL,
    "skippedCount" INTEGER NOT NULL DEFAULT 0,
    "skippedRows" JSONB NOT NULL DEFAULT '[]',
    "postedById" TEXT,
    "postedAt" TIMESTAMP(3),
    "cancelledById" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "cancelReason" VARCHAR(500),
    "idempotencyKey" VARCHAR(100),
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payroll_imports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "misa_exports" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "exportNo" INTEGER NOT NULL,
    "periodId" TEXT NOT NULL,
    "onlyNew" BOOLEAN NOT NULL,
    "entryCount" INTEGER NOT NULL,
    "lineCount" INTEGER NOT NULL,
    "manualEntryCount" INTEGER NOT NULL,
    "storedFileId" TEXT NOT NULL,
    "exportedById" TEXT NOT NULL,
    "exportedAt" TIMESTAMP(3) NOT NULL,
    "idempotencyKey" VARCHAR(100),

    CONSTRAINT "misa_exports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "misa_export_entries" (
    "misaExportId" TEXT NOT NULL,
    "journalEntryId" TEXT NOT NULL,
    "sheet" "MisaExportSheet" NOT NULL,
    "checksumAtExport" CHAR(64) NOT NULL,
    "statusAtExport" "JournalEntryStatus" NOT NULL,

    CONSTRAINT "misa_export_entries_pkey" PRIMARY KEY ("misaExportId","journalEntryId")
);

-- CreateTable
CREATE TABLE "misa_export_rules" (
    "misaExportId" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,

    CONSTRAINT "misa_export_rules_pkey" PRIMARY KEY ("misaExportId","ruleId")
);

-- CreateIndex
CREATE UNIQUE INDEX "posting_suggestion_stats_pair_key" ON "posting_suggestion_stats"("companyId", "normalizedDescription", "dimensionKey", "debitAccountId", "creditAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_imports_companyId_createdById_idempotencyKey_key" ON "payroll_imports"("companyId", "createdById", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "misa_exports_companyId_exportNo_key" ON "misa_exports"("companyId", "exportNo");

-- CreateIndex
CREATE UNIQUE INDEX "misa_exports_companyId_exportedById_idempotencyKey_key" ON "misa_exports"("companyId", "exportedById", "idempotencyKey");

-- CreateIndex
CREATE INDEX "misa_export_entries_journalEntryId_idx" ON "misa_export_entries"("journalEntryId");

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_payrollImportId_fkey" FOREIGN KEY ("payrollImportId") REFERENCES "payroll_imports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posting_suggestion_stats" ADD CONSTRAINT "posting_suggestion_stats_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posting_suggestion_stats" ADD CONSTRAINT "posting_suggestion_stats_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posting_suggestion_stats" ADD CONSTRAINT "posting_suggestion_stats_expenseItemId_fkey" FOREIGN KEY ("expenseItemId") REFERENCES "expense_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posting_suggestion_stats" ADD CONSTRAINT "posting_suggestion_stats_debitAccountId_fkey" FOREIGN KEY ("debitAccountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posting_suggestion_stats" ADD CONSTRAINT "posting_suggestion_stats_creditAccountId_fkey" FOREIGN KEY ("creditAccountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_imports" ADD CONSTRAINT "payroll_imports_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_imports" ADD CONSTRAINT "payroll_imports_storedFileId_fkey" FOREIGN KEY ("storedFileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_imports" ADD CONSTRAINT "payroll_imports_postedById_fkey" FOREIGN KEY ("postedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_imports" ADD CONSTRAINT "payroll_imports_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_imports" ADD CONSTRAINT "payroll_imports_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_exports" ADD CONSTRAINT "misa_exports_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_exports" ADD CONSTRAINT "misa_exports_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "accounting_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_exports" ADD CONSTRAINT "misa_exports_storedFileId_fkey" FOREIGN KEY ("storedFileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_exports" ADD CONSTRAINT "misa_exports_exportedById_fkey" FOREIGN KEY ("exportedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_export_entries" ADD CONSTRAINT "misa_export_entries_misaExportId_fkey" FOREIGN KEY ("misaExportId") REFERENCES "misa_exports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_export_entries" ADD CONSTRAINT "misa_export_entries_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "journal_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_export_rules" ADD CONSTRAINT "misa_export_rules_misaExportId_fkey" FOREIGN KEY ("misaExportId") REFERENCES "misa_exports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_export_rules" ADD CONSTRAINT "misa_export_rules_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "misa_mapping_rules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

-- The general journal and the list of drafts are searched by a part of a description or of a
-- document number. No index uses the extension yet: each comes with the query it serves. `pg_trgm`
-- is a trusted extension, like `unaccent`: the owner of the database may add it.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- QT-82 d: a month has one import in force, draft or posted. Cancelled, the month is free again.
CREATE UNIQUE INDEX "payroll_imports_month_in_force_key"
    ON "payroll_imports" ("companyId", "salaryMonth")
    WHERE "status" IN ('DRAFT', 'POSTED');

-- `skippedCount` is the length of `skippedRows`. CASE, since jsonb_array_length raises an error on
-- anything but an array and the parts of an AND are not evaluated in a fixed order.
ALTER TABLE "payroll_imports" ADD CONSTRAINT "payroll_imports_skipped_check"
    CHECK (CASE WHEN jsonb_typeof("skippedRows") = 'array'
        THEN jsonb_array_length("skippedRows") = "skippedCount"
        ELSE false
        END);

-- FIN-02 QT-89 g: nobody deletes an export. Later exports are compared with it, and a rule it
-- applied counts as used.
CREATE FUNCTION "misa_exports_refuse_delete"() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'misa_exports: % is not allowed, an export is never deleted', TG_OP
        USING ERRCODE = 'integrity_constraint_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "misa_exports_no_delete"
    BEFORE DELETE ON "misa_exports"
    FOR EACH ROW EXECUTE FUNCTION "misa_exports_refuse_delete"();

-- TRUNCATE fires no row trigger.
CREATE TRIGGER "misa_exports_no_truncate"
    BEFORE TRUNCATE ON "misa_exports"
    FOR EACH STATEMENT EXECUTE FUNCTION "misa_exports_refuse_delete"();
