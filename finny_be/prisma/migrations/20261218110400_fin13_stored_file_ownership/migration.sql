-- FIN-13: whose a stored file is, what it was kept for and the hash of its bytes (data design
-- 3.17). Three nullable columns: the backend before this one writes files without them and keeps
-- running. Files kept before this migration stay without a company and a purpose.

-- CreateEnum
CREATE TYPE "StoredFilePurpose" AS ENUM ('JOURNAL_EVIDENCE', 'PAYROLL_IMPORT', 'MISA_EXPORT', 'RECONCILIATION_EVIDENCE');

-- AlterTable
ALTER TABLE "stored_files" ADD COLUMN     "companyId" TEXT,
ADD COLUMN     "contentHash" CHAR(64),
ADD COLUMN     "purpose" "StoredFilePurpose";

-- AddForeignKey
ALTER TABLE "stored_files" ADD CONSTRAINT "stored_files_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
