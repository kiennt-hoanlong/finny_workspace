-- FIN-13: journal entries, their lines, attached files and revision history (data design 3.2 to
-- 3.5). Additive only: four new tables, so the backend before this one keeps running. The foreign
-- keys to `document_number_sequences` and `payroll_imports` come with the migrations that create
-- those tables. The end of this file holds what schema.prisma cannot describe.

-- CreateEnum
CREATE TYPE "JournalEntryStatus" AS ENUM ('DRAFT', 'POSTED', 'REVERSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "JournalEntryKind" AS ENUM ('NORMAL', 'REVERSAL', 'CLOSING', 'SYSTEM');

-- CreateEnum
CREATE TYPE "JournalEntryOrigin" AS ENUM ('MANUAL', 'PAYROLL_IMPORT', 'SOURCE_DOCUMENT');

-- CreateEnum
CREATE TYPE "JournalEntryInputMode" AS ENUM ('LINE', 'PAIR');

-- CreateEnum
CREATE TYPE "JournalEntryCopyKind" AS ENUM ('DUPLICATE', 'REDO');

-- CreateEnum
CREATE TYPE "DocumentNumberSource" AS ENUM ('SYSTEM', 'MANUAL');

-- CreateEnum
CREATE TYPE "ExchangeRateType" AS ENUM ('ACTUAL', 'BOOK', 'ADVANCE', 'CONTRACT');

-- CreateEnum
CREATE TYPE "JournalAttachmentPurpose" AS ENUM ('EVIDENCE', 'REVERSAL_BASIS');

-- CreateEnum
CREATE TYPE "JournalRevisionKind" AS ENUM ('AMEND', 'CANCEL');

-- CreateTable
CREATE TABLE "journal_entries" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "status" "JournalEntryStatus" NOT NULL,
    "kind" "JournalEntryKind" NOT NULL,
    "origin" "JournalEntryOrigin" NOT NULL,
    "postingDate" DATE NOT NULL,
    "documentDate" DATE,
    "fiscalYearId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "documentTypeId" TEXT,
    "documentNumber" VARCHAR(50),
    "expectedDocumentNumber" VARCHAR(50),
    "documentNumberSource" "DocumentNumberSource" NOT NULL,
    "documentSequenceId" TEXT,
    "documentCycleKey" VARCHAR(10),
    "description" TEXT NOT NULL DEFAULT '',
    "currencyCode" CHAR(3) NOT NULL DEFAULT 'VND',
    "exchangeRate" DECIMAL(18,6) NOT NULL DEFAULT 1,
    "templateId" TEXT,
    "inputMode" "JournalEntryInputMode" NOT NULL,
    "entryNumber" VARCHAR(30),
    "entryNumberSeq" INTEGER,
    "totalAmount" DECIMAL(18,0) NOT NULL,
    "postedById" TEXT,
    "postedAt" TIMESTAMP(3),
    "checksum" CHAR(64),
    "checksumVersion" SMALLINT,
    "revisionCount" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    "reversesEntryId" TEXT,
    "reversalBasis" VARCHAR(500),
    "copiedFromEntryId" TEXT,
    "copyKind" "JournalEntryCopyKind",
    "cancelledById" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "cancelReason" VARCHAR(500),
    "needsMisaReexport" BOOLEAN NOT NULL DEFAULT false,
    "payrollImportId" TEXT,
    "payrollEmployeeId" TEXT,
    "sourceModule" VARCHAR(20),
    "sourceDocumentType" VARCHAR(40),
    "sourceDocumentId" TEXT,
    "sourceEvent" VARCHAR(50),
    "sourceEventKey" VARCHAR(100) NOT NULL DEFAULT '',
    "idempotencyKey" VARCHAR(100),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedById" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "journal_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_entry_lines" (
    "id" TEXT NOT NULL,
    "journalEntryId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "postingDate" DATE NOT NULL,
    "lineNo" INTEGER NOT NULL,
    "pairNo" INTEGER,
    "accountId" TEXT NOT NULL,
    "debit" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "credit" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "partnerId" TEXT,
    "partnerCodeAtPosting" VARCHAR(30),
    "employeeId" TEXT,
    "departmentId" TEXT,
    "expenseItemId" TEXT,
    "deductibleAtPosting" BOOLEAN,
    "projectId" TEXT,
    "projectItemId" TEXT,
    "fundSourceId" TEXT,
    "foreignAmount" DECIMAL(18,2),
    "lineExchangeRate" DECIMAL(18,6),
    "rateType" "ExchangeRateType",
    "suggestedBookRate" DECIMAL(18,6),
    "rateOverrideReason" VARCHAR(255),
    "description" TEXT,
    "contraAccountText" TEXT NOT NULL,
    "dueDate" DATE,
    "roundingAdjusted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "journal_entry_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_entry_attachments" (
    "id" TEXT NOT NULL,
    "journalEntryId" TEXT NOT NULL,
    "storedFileId" TEXT NOT NULL,
    "purpose" "JournalAttachmentPurpose" NOT NULL,
    "fileCategory" VARCHAR(40),
    "note" VARCHAR(500),
    "attachedById" TEXT NOT NULL,
    "attachedAt" TIMESTAMP(3) NOT NULL,
    "attachReason" VARCHAR(500),
    "detachedById" TEXT,
    "detachedAt" TIMESTAMP(3),
    "detachReason" VARCHAR(500),
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "journal_entry_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_entry_revisions" (
    "id" TEXT NOT NULL,
    "journalEntryId" TEXT NOT NULL,
    "revisionNo" INTEGER NOT NULL,
    "kind" "JournalRevisionKind" NOT NULL,
    "before" JSONB NOT NULL,
    "after" JSONB,
    "previousChecksum" CHAR(64) NOT NULL,
    "previousTotalAmount" DECIMAL(18,0) NOT NULL,
    "previousPostedById" TEXT NOT NULL,
    "previousPostedAt" TIMESTAMP(3) NOT NULL,
    "previousPeriodId" TEXT NOT NULL,
    "editedById" TEXT NOT NULL,
    "editedAt" TIMESTAMP(3) NOT NULL,
    "reason" VARCHAR(500) NOT NULL,

    CONSTRAINT "journal_entry_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "journal_entries_reversesEntryId_key" ON "journal_entries"("reversesEntryId");

-- CreateIndex
CREATE INDEX "journal_entries_companyId_periodId_status_idx" ON "journal_entries"("companyId", "periodId", "status");

-- CreateIndex
CREATE INDEX "journal_entries_companyId_fiscalYearId_status_idx" ON "journal_entries"("companyId", "fiscalYearId", "status");

-- CreateIndex
CREATE INDEX "journal_entries_companyId_documentNumber_idx" ON "journal_entries"("companyId", "documentNumber");

-- CreateIndex
CREATE INDEX "journal_entries_createdById_idx" ON "journal_entries"("createdById");

-- CreateIndex
CREATE UNIQUE INDEX "journal_entries_id_companyId_key" ON "journal_entries"("id", "companyId");

-- CreateIndex
CREATE UNIQUE INDEX "journal_entries_id_companyId_postingDate_key" ON "journal_entries"("id", "companyId", "postingDate");

-- CreateIndex
CREATE UNIQUE INDEX "journal_entries_companyId_fiscalYearId_entryNumberSeq_key" ON "journal_entries"("companyId", "fiscalYearId", "entryNumberSeq");

-- CreateIndex
CREATE UNIQUE INDEX "journal_entries_companyId_fiscalYearId_entryNumber_key" ON "journal_entries"("companyId", "fiscalYearId", "entryNumber");

-- CreateIndex
CREATE UNIQUE INDEX "journal_entries_payrollImportId_payrollEmployeeId_key" ON "journal_entries"("payrollImportId", "payrollEmployeeId");

-- CreateIndex
CREATE UNIQUE INDEX "journal_entries_companyId_createdById_idempotencyKey_key" ON "journal_entries"("companyId", "createdById", "idempotencyKey");

-- CreateIndex
CREATE INDEX "journal_entry_lines_account_ledger_idx" ON "journal_entry_lines"("companyId", "accountId", "postingDate", "journalEntryId", "lineNo");

-- CreateIndex
CREATE INDEX "journal_entry_lines_partnerId_idx" ON "journal_entry_lines"("partnerId");

-- CreateIndex
CREATE INDEX "journal_entry_lines_employeeId_idx" ON "journal_entry_lines"("employeeId");

-- CreateIndex
CREATE INDEX "journal_entry_lines_fundSourceId_idx" ON "journal_entry_lines"("fundSourceId");

-- CreateIndex
-- A constraint and not the plain unique index Prisma writes: only a constraint can be deferred. The
-- line numbers are then checked at the end of the transaction, so that lines can swap places (D-14)
-- one UPDATE at a time. Prisma sees the same unique index under the same name.
ALTER TABLE "journal_entry_lines" ADD CONSTRAINT "journal_entry_lines_journalEntryId_lineNo_key"
    UNIQUE ("journalEntryId", "lineNo") DEFERRABLE INITIALLY DEFERRED;

-- CreateIndex
CREATE INDEX "journal_entry_attachments_journalEntryId_idx" ON "journal_entry_attachments"("journalEntryId");

-- CreateIndex
CREATE UNIQUE INDEX "journal_entry_revisions_journalEntryId_revisionNo_key" ON "journal_entry_revisions"("journalEntryId", "revisionNo");

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_fiscalYearId_fkey" FOREIGN KEY ("fiscalYearId") REFERENCES "fiscal_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "accounting_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_documentTypeId_fkey" FOREIGN KEY ("documentTypeId") REFERENCES "voucher_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_currencyCode_fkey" FOREIGN KEY ("currencyCode") REFERENCES "currencies"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "sample_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_postedById_fkey" FOREIGN KEY ("postedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_reversesEntryId_companyId_fkey" FOREIGN KEY ("reversesEntryId", "companyId") REFERENCES "journal_entries"("id", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_payrollEmployeeId_fkey" FOREIGN KEY ("payrollEmployeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_lines" ADD CONSTRAINT "journal_entry_lines_journalEntryId_companyId_postingDate_fkey" FOREIGN KEY ("journalEntryId", "companyId", "postingDate") REFERENCES "journal_entries"("id", "companyId", "postingDate") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_lines" ADD CONSTRAINT "journal_entry_lines_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_lines" ADD CONSTRAINT "journal_entry_lines_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_lines" ADD CONSTRAINT "journal_entry_lines_companyId_employeeId_fkey" FOREIGN KEY ("companyId", "employeeId") REFERENCES "employees"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_lines" ADD CONSTRAINT "journal_entry_lines_companyId_departmentId_fkey" FOREIGN KEY ("companyId", "departmentId") REFERENCES "departments"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_lines" ADD CONSTRAINT "journal_entry_lines_expenseItemId_fkey" FOREIGN KEY ("expenseItemId") REFERENCES "expense_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_lines" ADD CONSTRAINT "journal_entry_lines_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_lines" ADD CONSTRAINT "journal_entry_lines_projectItemId_fkey" FOREIGN KEY ("projectItemId") REFERENCES "project_sub_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_lines" ADD CONSTRAINT "journal_entry_lines_fundSourceId_fkey" FOREIGN KEY ("fundSourceId") REFERENCES "cash_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_attachments" ADD CONSTRAINT "journal_entry_attachments_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "journal_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_attachments" ADD CONSTRAINT "journal_entry_attachments_storedFileId_fkey" FOREIGN KEY ("storedFileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_attachments" ADD CONSTRAINT "journal_entry_attachments_attachedById_fkey" FOREIGN KEY ("attachedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_attachments" ADD CONSTRAINT "journal_entry_attachments_detachedById_fkey" FOREIGN KEY ("detachedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_revisions" ADD CONSTRAINT "journal_entry_revisions_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "journal_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_revisions" ADD CONSTRAINT "journal_entry_revisions_previousPostedById_fkey" FOREIGN KEY ("previousPostedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_revisions" ADD CONSTRAINT "journal_entry_revisions_previousPeriodId_fkey" FOREIGN KEY ("previousPeriodId") REFERENCES "accounting_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_revisions" ADD CONSTRAINT "journal_entry_revisions_editedById_fkey" FOREIGN KEY ("editedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

-- ---------------------------------------------------------------------------------------------
-- journal_entries
-- ---------------------------------------------------------------------------------------------

ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_amounts_check"
    CHECK ("totalAmount" > 0 AND "exchangeRate" > 0);

-- A draft has no entry number. An entry that left draft has its number, who posted it and when,
-- its checksum and its document (type, number, date, numbering cycle): a manual document number
-- included, so no separate rule for `documentNumberSource`.
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_status_check"
    CHECK (CASE WHEN "status" = 'DRAFT'
        THEN "entryNumber" IS NULL AND "entryNumberSeq" IS NULL
        ELSE "entryNumber" IS NOT NULL AND "entryNumberSeq" IS NOT NULL
            AND "postedById" IS NOT NULL AND "postedAt" IS NOT NULL
            AND "checksum" IS NOT NULL AND "checksumVersion" IS NOT NULL
            AND "documentTypeId" IS NOT NULL AND "documentNumber" IS NOT NULL
            AND "documentDate" IS NOT NULL AND "documentCycleKey" IS NOT NULL
        END);

-- A reversal, and only a reversal, points to the entry it undoes (QT-23); it says on what ground and
-- its document date is its posting date. `IS NOT NULL` is spelled out: a comparison with NULL would
-- let the row through.
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_reversal_check"
    CHECK (("kind" = 'REVERSAL') = ("reversesEntryId" IS NOT NULL)
        AND ("kind" <> 'REVERSAL' OR (
            "reversalBasis" IS NOT NULL
            AND "documentDate" IS NOT NULL
            AND "documentDate" = "postingDate")));

ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_not_own_reversal_check"
    CHECK ("reversesEntryId" <> "id");

-- When and why go with the status CANCELLED, and with no other (QT-28).
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_cancelled_check"
    CHECK (("status" = 'CANCELLED') = ("cancelledAt" IS NOT NULL)
        AND ("status" = 'CANCELLED') = ("cancelReason" IS NOT NULL));

-- The origin says where the entry comes from, and the columns of that origin are filled for it
-- alone. An entry of a payroll import is of one employee: without the employee the unique index on
-- (payrollImportId, payrollEmployeeId) would not bind the row.
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_origin_check"
    CHECK (("origin" = 'PAYROLL_IMPORT') = ("payrollImportId" IS NOT NULL)
        AND ("payrollImportId" IS NULL) = ("payrollEmployeeId" IS NULL)
        AND ("origin" = 'SOURCE_DOCUMENT') = ("sourceDocumentId" IS NOT NULL));

-- The four columns that name the source voucher are filled together or not at all (QT-18).
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_source_document_check"
    CHECK (num_nulls("sourceModule", "sourceDocumentType", "sourceDocumentId", "sourceEvent") IN (0, 4));

-- QT-09 c, QT-10 f: a document number is used once per company, voucher type and numbering cycle
-- among the entries made by hand that are in the books. A number typed by the user is free again
-- once its entry is reversed or cancelled (the corrected entry carries the same number); a number
-- the system gave is never free again.
CREATE UNIQUE INDEX "journal_entries_document_number_key"
    ON "journal_entries" ("companyId", "documentTypeId", "documentCycleKey", "documentNumber")
    WHERE "origin" = 'MANUAL'
        AND ("status" = 'POSTED'
            OR ("status" IN ('REVERSED', 'CANCELLED') AND "documentNumberSource" = 'SYSTEM'));

-- QT-18: one entry in force per posting run of a source voucher. Its reversal does not count.
CREATE UNIQUE INDEX "journal_entries_source_event_key"
    ON "journal_entries" ("sourceModule", "sourceDocumentType", "sourceDocumentId", "sourceEvent", "sourceEventKey")
    WHERE "sourceDocumentId" IS NOT NULL AND "status" IN ('DRAFT', 'POSTED') AND "kind" <> 'REVERSAL';

-- QT-38: the order of the general journal, over the entries that are in the books.
CREATE INDEX "journal_entries_book_order_idx"
    ON "journal_entries" ("companyId", "postingDate", "entryNumberSeq")
    WHERE "status" IN ('POSTED', 'REVERSED');

-- "Cần xuất lại": few rows, counted on every page of the general journal.
CREATE INDEX "journal_entries_needs_misa_reexport_idx"
    ON "journal_entries" ("companyId")
    WHERE "needsMisaReexport";

-- QT-20, QT-63: a numbered entry is never deleted, its status only moves DRAFT -> POSTED ->
-- REVERSED or CANCELLED, and what identifies an entry that left draft never changes. Kept by the
-- database, so that no code path and no hand-written statement does otherwise.
CREATE FUNCTION "journal_entries_guard"() RETURNS trigger AS $$
DECLARE
    changed TEXT;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD."entryNumber" IS NOT NULL THEN
            RAISE EXCEPTION 'journal_entries: entry % is numbered and cannot be deleted', OLD."entryNumber"
                USING ERRCODE = 'integrity_constraint_violation';
        END IF;
        RETURN OLD;
    END IF;

    IF NEW."status" <> OLD."status" AND NOT (
        (OLD."status" = 'DRAFT' AND NEW."status" = 'POSTED')
        OR (OLD."status" = 'POSTED' AND NEW."status" IN ('REVERSED', 'CANCELLED'))
    ) THEN
        RAISE EXCEPTION 'journal_entries: the status cannot go from % to %', OLD."status", NEW."status"
            USING ERRCODE = 'integrity_constraint_violation';
    END IF;

    IF OLD."status" <> 'DRAFT' THEN
        changed := concat_ws(', ',
            CASE WHEN NEW."companyId" IS DISTINCT FROM OLD."companyId" THEN 'companyId' END,
            CASE WHEN NEW."kind" IS DISTINCT FROM OLD."kind" THEN 'kind' END,
            CASE WHEN NEW."origin" IS DISTINCT FROM OLD."origin" THEN 'origin' END,
            CASE WHEN NEW."reversesEntryId" IS DISTINCT FROM OLD."reversesEntryId" THEN 'reversesEntryId' END,
            CASE WHEN NEW."entryNumber" IS DISTINCT FROM OLD."entryNumber" THEN 'entryNumber' END,
            CASE WHEN NEW."entryNumberSeq" IS DISTINCT FROM OLD."entryNumberSeq" THEN 'entryNumberSeq' END,
            CASE WHEN NEW."fiscalYearId" IS DISTINCT FROM OLD."fiscalYearId" THEN 'fiscalYearId' END,
            CASE WHEN NEW."documentTypeId" IS DISTINCT FROM OLD."documentTypeId" THEN 'documentTypeId' END,
            CASE WHEN NEW."documentNumber" IS DISTINCT FROM OLD."documentNumber" THEN 'documentNumber' END,
            CASE WHEN NEW."documentNumberSource" IS DISTINCT FROM OLD."documentNumberSource" THEN 'documentNumberSource' END,
            CASE WHEN NEW."documentCycleKey" IS DISTINCT FROM OLD."documentCycleKey" THEN 'documentCycleKey' END);
        IF changed <> '' THEN
            RAISE EXCEPTION 'journal_entries: % cannot change once the entry has left draft', changed
                USING ERRCODE = 'integrity_constraint_violation';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "journal_entries_guard"
    BEFORE UPDATE OR DELETE ON "journal_entries"
    FOR EACH ROW EXECUTE FUNCTION "journal_entries_guard"();

CREATE FUNCTION "journal_entries_refuse_truncate"() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'journal_entries: TRUNCATE is not allowed, a numbered entry is never deleted'
        USING ERRCODE = 'integrity_constraint_violation';
END;
$$ LANGUAGE plpgsql;

-- TRUNCATE fires no row trigger, and one on "companies" or "users" would cascade here.
CREATE TRIGGER "journal_entries_no_truncate"
    BEFORE TRUNCATE ON "journal_entries"
    FOR EACH STATEMENT EXECUTE FUNCTION "journal_entries_refuse_truncate"();

-- ---------------------------------------------------------------------------------------------
-- journal_entry_lines
-- ---------------------------------------------------------------------------------------------

-- QT-04, QT-05: a line is a debit or a credit, never both, never neither.
ALTER TABLE "journal_entry_lines" ADD CONSTRAINT "journal_entry_lines_one_side_check"
    CHECK (("debit" > 0 AND "credit" = 0) OR ("debit" = 0 AND "credit" > 0));

ALTER TABLE "journal_entry_lines" ADD CONSTRAINT "journal_entry_lines_foreignAmount_check"
    CHECK ("foreignAmount" >= 0);

-- Debits equal credits in every entry, drafts included (UC 4.2, 9d). A CHECK sees one row; this
-- adds up all the lines of the entry. It waits for the end of the transaction, or for SET
-- CONSTRAINTS ALL IMMEDIATE as `LedgerWriteService.run` does, since the lines are written one
-- statement at a time in between.
CREATE FUNCTION "journal_entry_assert_balanced"(entry_id TEXT) RETURNS void AS $$
DECLARE
    total_debit NUMERIC;
    total_credit NUMERIC;
BEGIN
    SELECT COALESCE(SUM("debit"), 0), COALESCE(SUM("credit"), 0)
      INTO total_debit, total_credit
      FROM "journal_entry_lines"
     WHERE "journalEntryId" = entry_id;
    IF total_debit <> total_credit THEN
        RAISE EXCEPTION 'journal_entries: entry % is not balanced, debit % and credit %',
            entry_id, total_debit, total_credit
            USING ERRCODE = 'integrity_constraint_violation',
                CONSTRAINT = 'journal_entries_balanced';
    END IF;
END;
$$ LANGUAGE plpgsql;

CREATE FUNCTION "journal_entry_lines_check_balanced"() RETURNS trigger AS $$
BEGIN
    IF TG_OP <> 'INSERT' THEN
        PERFORM "journal_entry_assert_balanced"(OLD."journalEntryId");
    END IF;
    IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND NEW."journalEntryId" <> OLD."journalEntryId") THEN
        PERFORM "journal_entry_assert_balanced"(NEW."journalEntryId");
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER "journal_entry_lines_balanced"
    AFTER INSERT OR DELETE OR UPDATE OF "debit", "credit", "journalEntryId" ON "journal_entry_lines"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION "journal_entry_lines_check_balanced"();

CREATE FUNCTION "journal_entries_check_balanced"() RETURNS trigger AS $$
BEGIN
    PERFORM "journal_entry_assert_balanced"(NEW."id");
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Checked again when the status changes: whatever the lines went through, nothing unbalanced is
-- posted, reversed or cancelled.
CREATE CONSTRAINT TRIGGER "journal_entries_balanced"
    AFTER UPDATE OF "status" ON "journal_entries"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION "journal_entries_check_balanced"();

-- ---------------------------------------------------------------------------------------------
-- journal_entry_attachments
-- ---------------------------------------------------------------------------------------------

-- FIN-21 QT-17: a file is attached to an entry once at a time. Detached, it may be attached again.
CREATE UNIQUE INDEX "journal_entry_attachments_attached_file_key"
    ON "journal_entry_attachments" ("journalEntryId", "storedFileId")
    WHERE "detachedAt" IS NULL;

-- ---------------------------------------------------------------------------------------------
-- journal_entry_revisions
-- ---------------------------------------------------------------------------------------------

-- QT-29: nobody changes or removes what an entry was before it was amended or cancelled.
CREATE FUNCTION "journal_entry_revisions_refuse_change"() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'journal_entry_revisions is append only: % is not allowed', TG_OP
        USING ERRCODE = 'integrity_constraint_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "journal_entry_revisions_append_only"
    BEFORE UPDATE OR DELETE ON "journal_entry_revisions"
    FOR EACH ROW EXECUTE FUNCTION "journal_entry_revisions_refuse_change"();

-- TRUNCATE fires no row trigger.
CREATE TRIGGER "journal_entry_revisions_no_truncate"
    BEFORE TRUNCATE ON "journal_entry_revisions"
    FOR EACH STATEMENT EXECUTE FUNCTION "journal_entry_revisions_refuse_change"();
