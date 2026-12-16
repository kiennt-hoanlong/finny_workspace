-- CreateEnum
CREATE TYPE "ReportTemplate" AS ENUM ('B01', 'B02', 'B03');

-- CreateEnum
CREATE TYPE "ReportLineMethod" AS ENUM ('DEBIT_BALANCE', 'CREDIT_BALANCE', 'NET_BALANCE', 'DEBIT_TURNOVER', 'CREDIT_TURNOVER', 'DEBIT_BALANCE_BY_PARTNER', 'CREDIT_BALANCE_BY_PARTNER', 'DEBIT_BALANCE_BY_OBJECT', 'CREDIT_BALANCE_BY_OBJECT', 'DEBIT_BALANCE_BY_SUB_ACCOUNT', 'CREDIT_BALANCE_BY_SUB_ACCOUNT', 'CASH_FLOW_LINE', 'OPENING_DEBIT_BALANCE', 'OPENING_CREDIT_BALANCE', 'OPENING_DEBIT_BALANCE_BY_PARTNER', 'OPENING_CREDIT_BALANCE_BY_PARTNER', 'DEBIT_TURNOVER_EXCL_CLOSING', 'CREDIT_TURNOVER_EXCL_CLOSING');

-- CreateEnum
CREATE TYPE "ReportSign" AS ENUM ('PLUS', 'MINUS');

-- CreateEnum
CREATE TYPE "ReportTerm" AS ENUM ('SHORT', 'LONG', 'CASH_EQUIVALENT', 'NONE');

-- CreateEnum
CREATE TYPE "CashFlowDirection" AS ENUM ('INFLOW', 'OUTFLOW');

-- CreateTable
CREATE TABLE "report_lines" (
    "id" TEXT NOT NULL,
    "template" "ReportTemplate" NOT NULL,
    "code" VARCHAR(10) NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "parentId" TEXT,
    "isTotal" BOOLEAN NOT NULL DEFAULT false,
    "formula" TEXT,
    "isNegative" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_line_accounts" (
    "id" TEXT NOT NULL,
    "reportLineId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "method" "ReportLineMethod" NOT NULL,
    "contraAccountId" TEXT,
    "sign" "ReportSign" NOT NULL DEFAULT 'PLUS',
    "term" "ReportTerm" NOT NULL DEFAULT 'NONE',
    "isSeeded" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_line_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_flow_mappings" (
    "id" TEXT NOT NULL,
    "direction" "CashFlowDirection" NOT NULL,
    "contraAccountId" TEXT NOT NULL,
    "sampleEntryId" TEXT,
    "reportLineId" TEXT,
    "isExcluded" BOOLEAN NOT NULL DEFAULT false,
    "isSeeded" BOOLEAN NOT NULL DEFAULT false,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_flow_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "report_lines_template_code_key" ON "report_lines"("template", "code");

-- CreateIndex
-- NULL counted as equal (not expressible in schema.prisma).
CREATE UNIQUE INDEX "report_line_accounts_source_key" ON "report_line_accounts"("reportLineId", "accountId", "method", "contraAccountId", "term") NULLS NOT DISTINCT;

-- CreateIndex
-- NULL counted as equal (not expressible in schema.prisma).
CREATE UNIQUE INDEX "cash_flow_mappings_direction_contraAccountId_sampleEntryId_key" ON "cash_flow_mappings"("direction", "contraAccountId", "sampleEntryId") NULLS NOT DISTINCT;

-- AddForeignKey
ALTER TABLE "report_lines" ADD CONSTRAINT "report_lines_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "report_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_line_accounts" ADD CONSTRAINT "report_line_accounts_reportLineId_fkey" FOREIGN KEY ("reportLineId") REFERENCES "report_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_line_accounts" ADD CONSTRAINT "report_line_accounts_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_line_accounts" ADD CONSTRAINT "report_line_accounts_contraAccountId_fkey" FOREIGN KEY ("contraAccountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_flow_mappings" ADD CONSTRAINT "cash_flow_mappings_contraAccountId_fkey" FOREIGN KEY ("contraAccountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_flow_mappings" ADD CONSTRAINT "cash_flow_mappings_sampleEntryId_fkey" FOREIGN KEY ("sampleEntryId") REFERENCES "sample_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_flow_mappings" ADD CONSTRAINT "cash_flow_mappings_reportLineId_fkey" FOREIGN KEY ("reportLineId") REFERENCES "report_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_flow_mappings" ADD CONSTRAINT "cash_flow_mappings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

-- Only a total line has a formula.
ALTER TABLE "report_lines" ADD CONSTRAINT "report_lines_formula_check" CHECK ("formula" IS NULL OR "isTotal");

-- "Không tính" and a B03 line exclude each other, and one of them is set.
ALTER TABLE "cash_flow_mappings" ADD CONSTRAINT "cash_flow_mappings_line_check"
    CHECK ("isExcluded" = ("reportLineId" IS NULL));
