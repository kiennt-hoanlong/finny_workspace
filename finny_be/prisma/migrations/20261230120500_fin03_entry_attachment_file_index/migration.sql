-- "Đang gắn với N bản ghi" of a partner's file (FIN-21 UC-06 step 4) looks up the entries that hold it.

-- CreateIndex
CREATE INDEX "journal_entry_attachments_storedFileId_idx" ON "journal_entry_attachments"("storedFileId");
