-- A stored file remembers that a record took it: the 02:00 job removes only a file no record ever
-- held, so one taken off its record, or left by a deleted record, is kept (FIN-21 QT-22).
-- The column is nullable and nothing reads it but the new backend, so the previous backend keeps
-- running on this schema.

-- AlterTable
ALTER TABLE "stored_files" ADD COLUMN     "attachedAt" TIMESTAMP(3);

-- Files a record holds today were attached at the latest when they were uploaded.
UPDATE "stored_files" AS f
SET "attachedAt" = f."uploadedAt"
WHERE EXISTS (SELECT 1 FROM "payroll_account_requests" r WHERE r."documentId" = f."id")
   OR EXISTS (SELECT 1 FROM "fiscal_years" y WHERE y."taxNoticeFileId" = f."id" OR y."fsFileId" = f."id")
   OR EXISTS (SELECT 1 FROM "cash_sources" c WHERE c."confirmationFileId" = f."id")
   OR EXISTS (SELECT 1 FROM "accounting_regulations" g WHERE g."signedFileId" = f."id")
   OR EXISTS (SELECT 1 FROM "replaced_files" p WHERE p."fileId" = f."id");
