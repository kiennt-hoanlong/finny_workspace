-- FIN-13 UC 4.17 (TASK-1426): "Bút toán nhập bù". An import, what its file named that Finny could
-- not take, and on the entries and their lines where they come from. Additive only: two new tables,
-- five columns that may stay empty. The backend before this one goes on as long as no import is
-- made; going back to it after one is, see docs/operations.md.

-- CreateEnum
CREATE TYPE "EntryImportMarkCode" AS ENUM ('VOUCHER_TYPE_UNUSABLE', 'CURRENCY_UNUSABLE', 'PARTY_UNUSABLE', 'EMPLOYEE_REQUIRED', 'FUND_SOURCE_UNUSABLE', 'FUND_SOURCE_OF_OTHER_ACCOUNT', 'FUND_SOURCE_OF_OTHER_CURRENCY', 'DEPARTMENT_UNUSABLE', 'EXPENSE_ITEM_UNUSABLE', 'DUE_DATE_INVALID', 'DUE_DATE_BEFORE_DOCUMENT_DATE');

-- AlterTable
ALTER TABLE "journal_entries" ADD COLUMN     "entryImportId" TEXT,
ADD COLUMN     "entryImportRow" INTEGER;

-- AlterTable
ALTER TABLE "journal_entry_lines" ADD COLUMN     "entryImportId" TEXT,
ADD COLUMN     "entryImportRow" INTEGER,
ADD COLUMN     "misaAccountCode" VARCHAR(20);

-- CreateTable
CREATE TABLE "entry_imports" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "storedFileId" TEXT NOT NULL,
    "fromMonth" DATE,
    "toMonth" DATE,
    "rowCount" INTEGER NOT NULL,
    "documentCount" INTEGER NOT NULL,
    "entryCount" INTEGER NOT NULL,
    "skippedDocuments" JSONB NOT NULL DEFAULT '[]',
    "mergedDocuments" JSONB NOT NULL DEFAULT '[]',
    "lastPostedById" TEXT,
    "lastPostedAt" TIMESTAMP(3),
    "cancelledById" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "cancelReason" VARCHAR(1000),
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "entry_imports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entry_import_marks" (
    "id" TEXT NOT NULL,
    "journalEntryId" TEXT NOT NULL,
    "lineId" TEXT,
    "rowNo" INTEGER NOT NULL,
    "code" "EntryImportMarkCode" NOT NULL,
    "params" JSONB NOT NULL DEFAULT '{}',
    "dismissedById" TEXT,
    "dismissedAt" TIMESTAMP(3),

    CONSTRAINT "entry_import_marks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "entry_imports_storedFileId_key" ON "entry_imports"("storedFileId");

-- CreateIndex
CREATE INDEX "entry_imports_companyId_createdAt_idx" ON "entry_imports"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "entry_import_marks_journalEntryId_idx" ON "entry_import_marks"("journalEntryId");

-- CreateIndex
CREATE INDEX "entry_import_marks_lineId_idx" ON "entry_import_marks"("lineId");

-- CreateIndex
CREATE INDEX "journal_entries_entryImportId_status_idx" ON "journal_entries"("entryImportId", "status");

-- CreateIndex
CREATE INDEX "journal_entry_lines_entryImportId_idx" ON "journal_entry_lines"("entryImportId");

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_entryImportId_fkey" FOREIGN KEY ("entryImportId") REFERENCES "entry_imports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_lines" ADD CONSTRAINT "journal_entry_lines_entryImportId_fkey" FOREIGN KEY ("entryImportId") REFERENCES "entry_imports"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry_imports" ADD CONSTRAINT "entry_imports_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry_imports" ADD CONSTRAINT "entry_imports_storedFileId_fkey" FOREIGN KEY ("storedFileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry_imports" ADD CONSTRAINT "entry_imports_lastPostedById_fkey" FOREIGN KEY ("lastPostedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry_imports" ADD CONSTRAINT "entry_imports_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry_imports" ADD CONSTRAINT "entry_imports_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry_import_marks" ADD CONSTRAINT "entry_import_marks_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "journal_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry_import_marks" ADD CONSTRAINT "entry_import_marks_lineId_fkey" FOREIGN KEY ("lineId") REFERENCES "journal_entry_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry_import_marks" ADD CONSTRAINT "entry_import_marks_dismissedById_fkey" FOREIGN KEY ("dismissedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------------------------
-- Not expressible in schema.prisma.
-- ---------------------------------------------------------------------------------------------

-- As `journal_entries_origin_check` says of the other origins: the columns of an origin are filled
-- for it alone. A line may name an import whatever its entry is: its pair was added to that draft.
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_entry_import_check"
    CHECK (("origin" = 'ENTRY_IMPORT') = ("entryImportId" IS NOT NULL)
        AND ("entryImportId" IS NULL) = ("entryImportRow" IS NULL));

-- What is told together is filled together.
ALTER TABLE "entry_imports" ADD CONSTRAINT "entry_imports_months_check"
    CHECK (num_nulls("fromMonth", "toMonth") IN (0, 2) AND "fromMonth" <= "toMonth");
ALTER TABLE "entry_imports" ADD CONSTRAINT "entry_imports_posted_check"
    CHECK (num_nulls("lastPostedById", "lastPostedAt") IN (0, 2));
-- No reason: it was cancelled with its last draft, which was deleted (1307-q2).
ALTER TABLE "entry_imports" ADD CONSTRAINT "entry_imports_cancelled_check"
    CHECK (num_nulls("cancelledById", "cancelledAt") IN (0, 2)
        AND ("cancelReason" IS NULL OR "cancelledAt" IS NOT NULL));
ALTER TABLE "entry_imports" ADD CONSTRAINT "entry_imports_documents_check"
    CHECK (jsonb_typeof("skippedDocuments") = 'array' AND jsonb_typeof("mergedDocuments") = 'array');
ALTER TABLE "entry_import_marks" ADD CONSTRAINT "entry_import_marks_dismissed_check"
    CHECK (num_nulls("dismissedById", "dismissedAt") IN (0, 2));
