-- FIN-13 (issue #92, BA-Q-089): the reasons and notes below may have 1,000 characters. Only the
-- columns grow here; the limit of each box is a constant of @finny/shared. Growing a varchar does
-- not rewrite the table, and the backend before this one, which writes 500 at most, keeps working.

-- AlterTable
ALTER TABLE "journal_entries" ALTER COLUMN "reversalBasis" SET DATA TYPE VARCHAR(1000),
ALTER COLUMN "cancelReason" SET DATA TYPE VARCHAR(1000);

-- AlterTable
ALTER TABLE "journal_entry_revisions" ALTER COLUMN "reason" SET DATA TYPE VARCHAR(1000);

-- AlterTable: an amendment that adds or removes files writes its own reason here.
ALTER TABLE "journal_entry_attachments" ALTER COLUMN "attachReason" SET DATA TYPE VARCHAR(1000),
ALTER COLUMN "detachReason" SET DATA TYPE VARCHAR(1000);

-- AlterTable
ALTER TABLE "balance_reconciliation_runs" ALTER COLUMN "note" SET DATA TYPE VARCHAR(1000);

-- AlterTable
ALTER TABLE "balance_discrepancies" ALTER COLUMN "note" SET DATA TYPE VARCHAR(1000);

-- AlterTable
ALTER TABLE "payroll_imports" ALTER COLUMN "cancelReason" SET DATA TYPE VARCHAR(1000);
