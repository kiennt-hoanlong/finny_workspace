-- FIN-13: the counters of the entry numbers, the missing numbers that were accepted, the sequences
-- of the document numbers and the cash lines (data design 3.6 to 3.8). Additive only: four new
-- tables and the foreign key of `journal_entries.documentSequenceId`, a column nothing fills yet.

-- CreateEnum
CREATE TYPE "CashFlowLineDirection" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "CashFlowClassification" AS ENUM ('CLASSIFIED', 'UNCLASSIFIED', 'EXCLUDED');

-- CreateEnum
CREATE TYPE "CashFlowIndicatorSource" AS ENUM ('AUTO', 'MODULE', 'ACCOUNTANT');

-- CreateTable
CREATE TABLE "cash_flow_lines" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "journalEntryId" TEXT NOT NULL,
    "journalLineId" TEXT NOT NULL,
    "groupNo" INTEGER NOT NULL,
    "partNo" INTEGER NOT NULL DEFAULT 1,
    "direction" "CashFlowLineDirection" NOT NULL,
    "amount" DECIMAL(18,0) NOT NULL,
    "contraAccountIds" TEXT[],
    "contraAccountText" TEXT NOT NULL,
    "contraPartnerId" TEXT,
    "classification" "CashFlowClassification" NOT NULL,
    "indicatorId" TEXT,
    "source" "CashFlowIndicatorSource" NOT NULL,
    "autoClassification" "CashFlowClassification" NOT NULL,
    "autoIndicatorId" TEXT,
    "sources" JSONB NOT NULL,
    "editedById" TEXT,
    "editedAt" TIMESTAMP(3),
    "editReason" VARCHAR(255),
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "cash_flow_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_number_counters" (
    "companyId" TEXT NOT NULL,
    "fiscalYearId" TEXT NOT NULL,
    "lastSeq" INTEGER NOT NULL,

    CONSTRAINT "journal_number_counters_pkey" PRIMARY KEY ("companyId","fiscalYearId")
);

-- CreateTable
CREATE TABLE "journal_number_accepted_gaps" (
    "companyId" TEXT NOT NULL,
    "fiscalYearId" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "incidentId" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "journal_number_accepted_gaps_pkey" PRIMARY KEY ("companyId","fiscalYearId","seq")
);

-- CreateTable
CREATE TABLE "document_number_sequences" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "documentTypeId" TEXT NOT NULL,
    "numberingRuleId" TEXT,
    "cycleKey" VARCHAR(10) NOT NULL,
    "lastIssued" INTEGER NOT NULL,
    "firstIssuedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "closedByPeriodId" TEXT,

    CONSTRAINT "document_number_sequences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cash_flow_lines_companyId_classification_idx" ON "cash_flow_lines"("companyId", "classification");

-- CreateIndex
CREATE INDEX "cash_flow_lines_journalEntryId_idx" ON "cash_flow_lines"("journalEntryId");

-- CreateIndex
CREATE INDEX "cash_flow_lines_indicatorId_idx" ON "cash_flow_lines"("indicatorId");

-- CreateIndex
CREATE UNIQUE INDEX "cash_flow_lines_journalLineId_groupNo_partNo_key" ON "cash_flow_lines"("journalLineId", "groupNo", "partNo");

-- CreateIndex
CREATE UNIQUE INDEX "document_number_sequences_companyId_documentTypeId_cycleKey_key" ON "document_number_sequences"("companyId", "documentTypeId", "cycleKey");

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_documentSequenceId_fkey" FOREIGN KEY ("documentSequenceId") REFERENCES "document_number_sequences"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_flow_lines" ADD CONSTRAINT "cash_flow_lines_journalEntryId_companyId_fkey" FOREIGN KEY ("journalEntryId", "companyId") REFERENCES "journal_entries"("id", "companyId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_flow_lines" ADD CONSTRAINT "cash_flow_lines_journalLineId_fkey" FOREIGN KEY ("journalLineId") REFERENCES "journal_entry_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_flow_lines" ADD CONSTRAINT "cash_flow_lines_contraPartnerId_fkey" FOREIGN KEY ("contraPartnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_flow_lines" ADD CONSTRAINT "cash_flow_lines_indicatorId_fkey" FOREIGN KEY ("indicatorId") REFERENCES "report_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_flow_lines" ADD CONSTRAINT "cash_flow_lines_autoIndicatorId_fkey" FOREIGN KEY ("autoIndicatorId") REFERENCES "report_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_flow_lines" ADD CONSTRAINT "cash_flow_lines_editedById_fkey" FOREIGN KEY ("editedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_number_counters" ADD CONSTRAINT "journal_number_counters_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_number_counters" ADD CONSTRAINT "journal_number_counters_fiscalYearId_fkey" FOREIGN KEY ("fiscalYearId") REFERENCES "fiscal_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_number_accepted_gaps" ADD CONSTRAINT "journal_number_accepted_gaps_companyId_fiscalYearId_fkey" FOREIGN KEY ("companyId", "fiscalYearId") REFERENCES "journal_number_counters"("companyId", "fiscalYearId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_number_sequences" ADD CONSTRAINT "document_number_sequences_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_number_sequences" ADD CONSTRAINT "document_number_sequences_documentTypeId_fkey" FOREIGN KEY ("documentTypeId") REFERENCES "voucher_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_number_sequences" ADD CONSTRAINT "document_number_sequences_numberingRuleId_fkey" FOREIGN KEY ("numberingRuleId") REFERENCES "numbering_rules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_number_sequences" ADD CONSTRAINT "document_number_sequences_closedByPeriodId_fkey" FOREIGN KEY ("closedByPeriodId") REFERENCES "accounting_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

ALTER TABLE "cash_flow_lines" ADD CONSTRAINT "cash_flow_lines_amount_check"
    CHECK ("amount" > 0);

-- A cash line has an indicator exactly when it is classified.
ALTER TABLE "cash_flow_lines" ADD CONSTRAINT "cash_flow_lines_indicator_check"
    CHECK (("classification" = 'CLASSIFIED') = ("indicatorId" IS NOT NULL));

-- Somebody edited it exactly when the indicator is the accountant's choice (QT-79).
ALTER TABLE "cash_flow_lines" ADD CONSTRAINT "cash_flow_lines_edited_check"
    CHECK (("source" = 'ACCOUNTANT') = ("editedById" IS NOT NULL));
