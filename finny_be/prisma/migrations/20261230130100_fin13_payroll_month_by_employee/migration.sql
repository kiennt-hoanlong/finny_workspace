-- FIN-13 UC 4.16, 2i (TASK-1307, 1307-q1): a month takes as many payroll files as it needs, and an
-- employee has one payroll entry of the month in force: a draft, one in the books, or one reversed,
-- which comes back to the books when its reversal is cancelled. One cancelled or deleted by itself
-- lets the employee be taken in again.
--
-- The backend before this one keeps working: it leaves the new column empty, and looks for an import
-- of the month itself before it makes another one. docs/operations.md says what to run after a
-- rollback to it.

-- AlterTable
ALTER TABLE "journal_entries" ADD COLUMN "payrollMonth" DATE;

-- The entries made so far, but those of an import cancelled since: what was reversed there stays so.
UPDATE "journal_entries" AS "entry"
SET "payrollMonth" = "import"."salaryMonth"
FROM "payroll_imports" AS "import"
WHERE "import"."id" = "entry"."payrollImportId" AND "import"."status" <> 'CANCELLED';


-- ---------------------------------------------------------------------------------------------
-- Not expressible in schema.prisma.
-- ---------------------------------------------------------------------------------------------

-- Only an entry of an import is the pay of a month.
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_payroll_month_check"
    CHECK ("payrollMonth" IS NULL OR "payrollImportId" IS NOT NULL);

-- Of two people who take the same employee in at once, the second waits for the first, and is told.
CREATE UNIQUE INDEX "journal_entries_payroll_month_in_force_key"
    ON "journal_entries" ("companyId", "payrollEmployeeId", "payrollMonth")
    WHERE "payrollMonth" IS NOT NULL AND "status" <> 'CANCELLED';

-- What it was before: one import in force a month.
DROP INDEX "payroll_imports_month_in_force_key";
