-- FIN-13 UC 4.16 (TASK-1307): an employee whose row of the file is wrong is left out, the others are
-- taken in, and the entries of an import are posted one by one as each is ready. What the file says
-- of each row is kept: the amounts its entry was made of, or why it was left out. An expense line
-- without its department is marked until it has one.
--
-- The backend before this one keeps working on what it made: it reads and writes the columns it
-- knows, which stay. Of an import this one made it shows how many employees were left out, not which;
-- docs/operations.md says what to look at after a rollback to it.

-- CreateEnum
CREATE TYPE "PayrollImportMarkCode" AS ENUM ('DEPARTMENT_REQUIRED', 'DEPARTMENT_INVALID');

-- CreateTable
CREATE TABLE "payroll_import_rows" (
    "id" TEXT NOT NULL,
    "payrollImportId" TEXT NOT NULL,
    "lineNo" INTEGER NOT NULL,
    "employeeCode" TEXT NOT NULL,
    "jobTitle" TEXT,
    "journalEntryId" TEXT,
    "amounts" JSONB,
    "skipReasons" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "payroll_import_rows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_import_marks" (
    "id" TEXT NOT NULL,
    "journalEntryId" TEXT NOT NULL,
    "lineId" TEXT NOT NULL,
    "code" "PayrollImportMarkCode" NOT NULL,
    "params" JSONB NOT NULL DEFAULT '{}',
    "dismissedById" TEXT,
    "dismissedAt" TIMESTAMP(3),

    CONSTRAINT "payroll_import_marks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payroll_import_rows_journalEntryId_key" ON "payroll_import_rows"("journalEntryId");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_import_rows_payrollImportId_lineNo_key" ON "payroll_import_rows"("payrollImportId", "lineNo");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_import_marks_lineId_key" ON "payroll_import_marks"("lineId");

-- CreateIndex
CREATE INDEX "payroll_import_marks_journalEntryId_idx" ON "payroll_import_marks"("journalEntryId");

-- AddForeignKey
ALTER TABLE "payroll_import_rows" ADD CONSTRAINT "payroll_import_rows_payrollImportId_fkey" FOREIGN KEY ("payrollImportId") REFERENCES "payroll_imports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_import_rows" ADD CONSTRAINT "payroll_import_rows_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "journal_entries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_import_marks" ADD CONSTRAINT "payroll_import_marks_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "journal_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_import_marks" ADD CONSTRAINT "payroll_import_marks_lineId_fkey" FOREIGN KEY ("lineId") REFERENCES "journal_entry_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_import_marks" ADD CONSTRAINT "payroll_import_marks_dismissedById_fkey" FOREIGN KEY ("dismissedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------------------------
-- Not expressible in schema.prisma.
-- ---------------------------------------------------------------------------------------------

-- A row is taken in, with its amounts, or left out, with the reasons. CASE, since jsonb_array_length
-- raises an error on anything but an array and the parts of an AND are not evaluated in a fixed order.
ALTER TABLE "payroll_import_rows" ADD CONSTRAINT "payroll_import_rows_taken_check"
    CHECK (CASE WHEN jsonb_typeof("skipReasons") = 'array'
        THEN (jsonb_array_length("skipReasons") = 0) = ("amounts" IS NOT NULL)
        ELSE false
        END);

-- Only a row taken in has an entry.
ALTER TABLE "payroll_import_rows" ADD CONSTRAINT "payroll_import_rows_entry_check"
    CHECK ("journalEntryId" IS NULL OR "amounts" IS NOT NULL);

-- Who and when are told together.
ALTER TABLE "payroll_import_marks" ADD CONSTRAINT "payroll_import_marks_dismissed_check"
    CHECK (num_nulls("dismissedById", "dismissedAt") IN (0, 2));

-- `skippedRows` is what the backend before this one fills, one item an employee. This one leaves it
-- empty: its rows are in "payroll_import_rows".
ALTER TABLE "payroll_imports" DROP CONSTRAINT "payroll_imports_skipped_check";
ALTER TABLE "payroll_imports" ADD CONSTRAINT "payroll_imports_skipped_check"
    CHECK (CASE WHEN jsonb_typeof("skippedRows") = 'array'
        THEN jsonb_array_length("skippedRows") IN (0, "skippedCount")
        ELSE false
        END);

-- QT-82 d: a month has one import in force. One that took nobody in, every row of its file being
-- wrong, is kept for its list and holds no month.
DROP INDEX "payroll_imports_month_in_force_key";
CREATE UNIQUE INDEX "payroll_imports_month_in_force_key"
    ON "payroll_imports" ("companyId", "salaryMonth")
    WHERE "status" IN ('DRAFT', 'POSTED') AND "employeeCount" > 0;
