-- "Tệp đính kèm" of a partner (FIN-03 UC 4.3 step 1; FIN-21 UC-05 to UC-07). A row links one file to
-- one partner and goes when the file is taken off; the file stays. The files themselves are shared by
-- every company, so a row of "stored_files" for this purpose names none. The previous backend goes
-- on: nothing it reads or writes changes.

-- AlterEnum
ALTER TYPE "StoredFilePurpose" ADD VALUE 'PARTNER_DOCUMENT';

-- CreateTable
CREATE TABLE "partner_attachments" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "storedFileId" TEXT NOT NULL,
    "category" VARCHAR(60),
    "note" VARCHAR(1000),
    "attachedById" TEXT NOT NULL,
    "attachedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "partner_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "partner_attachments_storedFileId_idx" ON "partner_attachments"("storedFileId");

-- CreateIndex
CREATE UNIQUE INDEX "partner_attachments_partnerId_storedFileId_key" ON "partner_attachments"("partnerId", "storedFileId");

-- AddForeignKey
ALTER TABLE "partner_attachments" ADD CONSTRAINT "partner_attachments_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_attachments" ADD CONSTRAINT "partner_attachments_storedFileId_fkey" FOREIGN KEY ("storedFileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_attachments" ADD CONSTRAINT "partner_attachments_attachedById_fkey" FOREIGN KEY ("attachedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The files of a partner are in its "Lịch sử thay đổi" too, those taken off since found by their lines
-- alone. The read uses the same expression and the same kinds of record (`PartnerHistoryService`). The
-- read of the previous backend asks for three of the four kinds, which this index holds as well.
DROP INDEX "audit_logs_partner_child_idx";
CREATE INDEX "audit_logs_partner_child_idx"
  ON "audit_logs" ((COALESCE("after" ->> 'partnerId', "before" ->> 'partnerId')))
  WHERE "objectType" IN (
    'PARTNER_BANK_ACCOUNT', 'PARTNER_ALIAS', 'PARTNER_COMPANY_SETTING', 'PARTNER_ATTACHMENT'
  );
