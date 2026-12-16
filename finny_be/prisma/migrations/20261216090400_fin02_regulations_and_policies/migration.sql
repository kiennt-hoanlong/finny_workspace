-- CreateEnum
CREATE TYPE "RegulationTopic" AS ENUM ('VOUCHER', 'ACCOUNT', 'LEDGER', 'EXCHANGE_RATE', 'PROVISION', 'OTHER');

-- CreateEnum
CREATE TYPE "ReplacedFileOwnerType" AS ENUM ('REGULATION', 'FISCAL_YEAR');

-- CreateEnum
CREATE TYPE "AccountingPolicyKey" AS ENUM ('ACTUAL_EXCHANGE_RATE', 'SETTLEMENT_RATE', 'CASH_CREDIT_RATE', 'GOODS_WITHOUT_INVOICE', 'FIXED_ASSET_THRESHOLD', 'TOOL_ALLOCATION_MAX_MONTHS', 'TOOL_EXPENSE_AT_ONCE', 'PREPAID_ALLOCATION_METHOD', 'TOOL_SALE_UNALLOCATED', 'SERVICE_COST_FLOW', 'CASH_FLOW_METHOD');

-- CreateEnum
CREATE TYPE "ControlSettingKey" AS ENUM ('PERIOD_LOCK_DEADLINE_DAY', 'FS_ISSUE_DEADLINE_DAYS', 'CEO_CONFIRMS_THRESHOLD_CHANGE', 'REMINDER_INTERVAL_DAYS');

-- CreateTable
CREATE TABLE "accounting_regulations" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "documentNo" VARCHAR(50) NOT NULL,
    "issuedOn" DATE NOT NULL,
    "appliesFrom" DATE NOT NULL,
    "topic" "RegulationTopic" NOT NULL,
    "content" TEXT NOT NULL,
    "signedFileId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accounting_regulations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "replaced_files" (
    "id" TEXT NOT NULL,
    "ownerType" "ReplacedFileOwnerType" NOT NULL,
    "ownerId" TEXT NOT NULL,
    "fileId" TEXT NOT NULL,
    "replacedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "replacedById" TEXT NOT NULL,

    CONSTRAINT "replaced_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounting_policy_choices" (
    "id" TEXT NOT NULL,
    "fiscalYearId" TEXT NOT NULL,
    "policyKey" "AccountingPolicyKey" NOT NULL,
    "value" TEXT NOT NULL,
    "legalBasis" TEXT NOT NULL,
    "regulationId" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accounting_policy_choices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_control_settings" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "key" "ControlSettingKey" NOT NULL,
    "value" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_control_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "accounting_regulations_companyId_topic_idx" ON "accounting_regulations"("companyId", "topic");

-- CreateIndex
CREATE UNIQUE INDEX "accounting_regulations_companyId_documentNo_key" ON "accounting_regulations"("companyId", "documentNo");

-- CreateIndex
CREATE INDEX "replaced_files_ownerType_ownerId_replacedAt_idx" ON "replaced_files"("ownerType", "ownerId", "replacedAt");

-- CreateIndex
CREATE INDEX "accounting_policy_choices_regulationId_idx" ON "accounting_policy_choices"("regulationId");

-- CreateIndex
CREATE UNIQUE INDEX "accounting_policy_choices_fiscalYearId_policyKey_key" ON "accounting_policy_choices"("fiscalYearId", "policyKey");

-- CreateIndex
CREATE UNIQUE INDEX "company_control_settings_companyId_key_key" ON "company_control_settings"("companyId", "key");

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_unlockRegulationId_fkey" FOREIGN KEY ("unlockRegulationId") REFERENCES "accounting_regulations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounting_regulations" ADD CONSTRAINT "accounting_regulations_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounting_regulations" ADD CONSTRAINT "accounting_regulations_signedFileId_fkey" FOREIGN KEY ("signedFileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replaced_files" ADD CONSTRAINT "replaced_files_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replaced_files" ADD CONSTRAINT "replaced_files_replacedById_fkey" FOREIGN KEY ("replacedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounting_policy_choices" ADD CONSTRAINT "accounting_policy_choices_fiscalYearId_fkey" FOREIGN KEY ("fiscalYearId") REFERENCES "fiscal_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounting_policy_choices" ADD CONSTRAINT "accounting_policy_choices_regulationId_fkey" FOREIGN KEY ("regulationId") REFERENCES "accounting_regulations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_control_settings" ADD CONSTRAINT "company_control_settings_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_control_settings" ADD CONSTRAINT "company_control_settings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

ALTER TABLE "accounting_regulations" ADD CONSTRAINT "accounting_regulations_dates_check"
    CHECK ("appliesFrom" >= "issuedOn");
