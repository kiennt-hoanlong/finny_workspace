-- FIN-13 UC 4.18 to 4.20 (TASK-1304): the MISA version of the books. Additive only: three new
-- tables. An entry without a row here is in that version as its original says, not closed, so there
-- is nothing to fill in, and the backend before this one goes on without them.

-- CreateTable
CREATE TABLE "misa_version_entries" (
    "journalEntryId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "originalChanges" INTEGER NOT NULL,
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    "closedById" TEXT,
    "closedAt" TIMESTAMP(3),
    "isLeftOpen" BOOLEAN NOT NULL DEFAULT false,
    "isEdited" BOOLEAN NOT NULL DEFAULT false,
    "editedById" TEXT,
    "editedAt" TIMESTAMP(3),
    "postingDate" DATE,
    "periodId" TEXT,
    "documentDate" DATE,
    "documentTypeId" TEXT,
    "documentNumber" VARCHAR(50),
    "description" TEXT,
    "currencyCode" CHAR(3),
    "inputMode" "JournalEntryInputMode",
    "totalAmount" DECIMAL(18,0),
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "misa_version_entries_pkey" PRIMARY KEY ("journalEntryId")
);

-- CreateTable
CREATE TABLE "misa_version_lines" (
    "id" TEXT NOT NULL,
    "journalEntryId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "lineNo" INTEGER NOT NULL,
    "pairNo" INTEGER,
    "accountId" TEXT NOT NULL,
    "debit" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "credit" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "partnerId" TEXT,
    "partnerCodeAtPosting" VARCHAR(30),
    "employeeId" TEXT,
    "employeeNameLogSeq" INTEGER,
    "departmentId" TEXT,
    "expenseItemId" TEXT,
    "deductibleAtPosting" BOOLEAN,
    "projectId" TEXT,
    "projectItemId" TEXT,
    "fundSourceId" TEXT,
    "foreignAmount" DECIMAL(18,2),
    "lineExchangeRate" DECIMAL(24,6),
    "rateType" "ExchangeRateType",
    "suggestedBookRate" DECIMAL(24,6),
    "rateOverrideReason" VARCHAR(255),
    "description" TEXT,
    "contraAccountText" TEXT NOT NULL,
    "dueDate" DATE,
    "roundingAdjusted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "misa_version_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "misa_version_attachments" (
    "id" TEXT NOT NULL,
    "journalEntryId" TEXT NOT NULL,
    "storedFileId" TEXT NOT NULL,
    "purpose" "JournalAttachmentPurpose" NOT NULL,
    "fileCategory" VARCHAR(40),
    "note" VARCHAR(500),
    "attachedById" TEXT NOT NULL,
    "attachedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "misa_version_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "misa_version_entries_companyId_postingDate_idx" ON "misa_version_entries"("companyId", "postingDate");

-- CreateIndex
CREATE UNIQUE INDEX "misa_version_entries_journalEntryId_companyId_key" ON "misa_version_entries"("journalEntryId", "companyId");

-- CreateIndex
CREATE INDEX "misa_version_lines_companyId_accountId_idx" ON "misa_version_lines"("companyId", "accountId");

-- CreateIndex
CREATE INDEX "misa_version_lines_partnerId_idx" ON "misa_version_lines"("partnerId");

-- CreateIndex
CREATE INDEX "misa_version_lines_employeeId_idx" ON "misa_version_lines"("employeeId");

-- CreateIndex
CREATE INDEX "misa_version_lines_fundSourceId_idx" ON "misa_version_lines"("fundSourceId");

-- CreateIndex
CREATE UNIQUE INDEX "misa_version_lines_journalEntryId_lineNo_key" ON "misa_version_lines"("journalEntryId", "lineNo");

-- CreateIndex
CREATE UNIQUE INDEX "misa_version_attachments_journalEntryId_storedFileId_key" ON "misa_version_attachments"("journalEntryId", "storedFileId");

-- AddForeignKey
ALTER TABLE "misa_version_entries" ADD CONSTRAINT "misa_version_entries_journalEntryId_companyId_fkey" FOREIGN KEY ("journalEntryId", "companyId") REFERENCES "journal_entries"("id", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_entries" ADD CONSTRAINT "misa_version_entries_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_entries" ADD CONSTRAINT "misa_version_entries_editedById_fkey" FOREIGN KEY ("editedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_entries" ADD CONSTRAINT "misa_version_entries_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "accounting_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_entries" ADD CONSTRAINT "misa_version_entries_documentTypeId_fkey" FOREIGN KEY ("documentTypeId") REFERENCES "voucher_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_entries" ADD CONSTRAINT "misa_version_entries_currencyCode_fkey" FOREIGN KEY ("currencyCode") REFERENCES "currencies"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_lines" ADD CONSTRAINT "misa_version_lines_journalEntryId_companyId_fkey" FOREIGN KEY ("journalEntryId", "companyId") REFERENCES "misa_version_entries"("journalEntryId", "companyId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_lines" ADD CONSTRAINT "misa_version_lines_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_lines" ADD CONSTRAINT "misa_version_lines_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_lines" ADD CONSTRAINT "misa_version_lines_companyId_employeeId_fkey" FOREIGN KEY ("companyId", "employeeId") REFERENCES "employees"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_lines" ADD CONSTRAINT "misa_version_lines_companyId_departmentId_fkey" FOREIGN KEY ("companyId", "departmentId") REFERENCES "departments"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_lines" ADD CONSTRAINT "misa_version_lines_expenseItemId_fkey" FOREIGN KEY ("expenseItemId") REFERENCES "expense_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_lines" ADD CONSTRAINT "misa_version_lines_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_lines" ADD CONSTRAINT "misa_version_lines_projectItemId_fkey" FOREIGN KEY ("projectItemId") REFERENCES "project_sub_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_lines" ADD CONSTRAINT "misa_version_lines_fundSourceId_fkey" FOREIGN KEY ("fundSourceId") REFERENCES "cash_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_attachments" ADD CONSTRAINT "misa_version_attachments_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "misa_version_entries"("journalEntryId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_attachments" ADD CONSTRAINT "misa_version_attachments_storedFileId_fkey" FOREIGN KEY ("storedFileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_version_attachments" ADD CONSTRAINT "misa_version_attachments_attachedById_fkey" FOREIGN KEY ("attachedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

-- The content stands for that of the original from the moment someone edits the entry in the MISA
-- version until "Lấy theo version gốc": all of it or none.
ALTER TABLE "misa_version_entries" ADD CONSTRAINT "misa_version_entries_content_check"
    CHECK (num_nulls("editedById", "editedAt", "postingDate", "periodId", "documentDate",
        "documentTypeId", "documentNumber", "description", "currencyCode", "inputMode", "totalAmount")
        = CASE WHEN "isEdited" THEN 0 ELSE 11 END);

ALTER TABLE "misa_version_entries" ADD CONSTRAINT "misa_version_entries_totalAmount_check"
    CHECK ("totalAmount" > 0);

-- "Đã chốt" says by whom and when, and an entry closed is no longer left open.
ALTER TABLE "misa_version_entries" ADD CONSTRAINT "misa_version_entries_closed_check"
    CHECK ("isClosed" = ("closedAt" IS NOT NULL)
        AND "isClosed" = ("closedById" IS NOT NULL)
        AND NOT ("isClosed" AND "isLeftOpen"));

-- QT-04, QT-05, as on "journal_entry_lines".
ALTER TABLE "misa_version_lines" ADD CONSTRAINT "misa_version_lines_one_side_check"
    CHECK (("debit" > 0 AND "credit" = 0) OR ("debit" = 0 AND "credit" > 0));

ALTER TABLE "misa_version_lines" ADD CONSTRAINT "misa_version_lines_foreignAmount_check"
    CHECK ("foreignAmount" >= 0);

-- The debits and the credits of an entry both come to its total: an edited entry is balanced and has
-- its lines, one that follows its original has none. It waits for the end of the transaction, or for
-- SET CONSTRAINTS ALL IMMEDIATE as `LedgerWriteService.run` does, since the entry and its lines are
-- written one statement at a time in between.
CREATE FUNCTION "misa_version_assert_balanced"(entry_id TEXT) RETURNS void AS $$
DECLARE
    total NUMERIC;
    total_debit NUMERIC;
    total_credit NUMERIC;
BEGIN
    SELECT COALESCE(SUM("totalAmount"), 0)
      INTO total
      FROM "misa_version_entries"
     WHERE "journalEntryId" = entry_id;
    SELECT COALESCE(SUM("debit"), 0), COALESCE(SUM("credit"), 0)
      INTO total_debit, total_credit
      FROM "misa_version_lines"
     WHERE "journalEntryId" = entry_id;
    IF total_debit <> total OR total_credit <> total THEN
        RAISE EXCEPTION 'misa_version_entries: entry % is not balanced, debit %, credit % and total %',
            entry_id, total_debit, total_credit, total
            USING ERRCODE = 'integrity_constraint_violation',
                CONSTRAINT = 'misa_version_entries_balanced';
    END IF;
END;
$$ LANGUAGE plpgsql;

CREATE FUNCTION "misa_version_check_balanced"() RETURNS trigger AS $$
BEGIN
    IF TG_OP <> 'INSERT' THEN
        PERFORM "misa_version_assert_balanced"(OLD."journalEntryId");
    END IF;
    IF TG_OP <> 'DELETE' THEN
        PERFORM "misa_version_assert_balanced"(NEW."journalEntryId");
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER "misa_version_entries_balanced"
    AFTER INSERT OR UPDATE OF "totalAmount" ON "misa_version_entries"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION "misa_version_check_balanced"();

CREATE CONSTRAINT TRIGGER "misa_version_lines_balanced"
    AFTER INSERT OR DELETE OR UPDATE OF "debit", "credit", "journalEntryId" ON "misa_version_lines"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION "misa_version_check_balanced"();
