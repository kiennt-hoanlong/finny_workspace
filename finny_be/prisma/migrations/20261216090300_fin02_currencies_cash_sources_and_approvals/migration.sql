-- CreateEnum
CREATE TYPE "CashSourceKind" AS ENUM ('CASH', 'BANK', 'E_WALLET');

-- CreateEnum
CREATE TYPE "CashSourceStatus" AS ENUM ('PENDING', 'ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "ApprovalRequestKind" AS ENUM ('CASH_SOURCE_CREATE', 'CASH_SOURCE_CUSTODIAN_CHANGE', 'CASH_SOURCE_DEACTIVATE', 'CASH_SOURCE_REACTIVATE', 'CONTROL_SETTING_CHANGE', 'PERIOD_REOPEN', 'FS_ISSUE_DATE_CHANGE');

-- CreateEnum
CREATE TYPE "ApprovalRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'EXPIRED');

-- CreateTable
CREATE TABLE "currencies" (
    "code" CHAR(3) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "decimals" INTEGER NOT NULL DEFAULT 2,
    "isBase" BOOLEAN NOT NULL DEFAULT false,
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "currencies_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "approval_requests" (
    "id" TEXT NOT NULL,
    "companyId" TEXT,
    "kind" "ApprovalRequestKind" NOT NULL,
    "targetType" VARCHAR(50) NOT NULL,
    "targetKey" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "changes" JSONB NOT NULL,
    "reason" TEXT,
    "evidenceFileIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "requesterId" TEXT NOT NULL,
    "status" "ApprovalRequestStatus" NOT NULL DEFAULT 'PENDING',
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "lastRemindedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "approval_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_sources" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "kind" "CashSourceKind" NOT NULL,
    "bankId" TEXT,
    "walletProvider" VARCHAR(200),
    "accountNumber" VARCHAR(50),
    "branch" VARCHAR(255),
    "currencyCode" CHAR(3) NOT NULL,
    "accountId" TEXT NOT NULL,
    "custodianUserId" TEXT NOT NULL,
    "minBalance" DECIMAL(18,2),
    "maxCashBalance" DECIMAL(18,2),
    "confirmationFileId" TEXT,
    "status" "CashSourceStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_sources_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "approval_requests_status_createdAt_idx" ON "approval_requests"("status", "createdAt");

-- CreateIndex
CREATE INDEX "approval_requests_companyId_status_idx" ON "approval_requests"("companyId", "status");

-- CreateIndex
CREATE INDEX "cash_sources_accountId_idx" ON "cash_sources"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "cash_sources_companyId_code_key" ON "cash_sources"("companyId", "code");

-- AddForeignKey
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_sources" ADD CONSTRAINT "cash_sources_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_sources" ADD CONSTRAINT "cash_sources_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "banks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_sources" ADD CONSTRAINT "cash_sources_currencyCode_fkey" FOREIGN KEY ("currencyCode") REFERENCES "currencies"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_sources" ADD CONSTRAINT "cash_sources_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_sources" ADD CONSTRAINT "cash_sources_custodianUserId_fkey" FOREIGN KEY ("custodianUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_sources" ADD CONSTRAINT "cash_sources_confirmationFileId_fkey" FOREIGN KEY ("confirmationFileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

CREATE UNIQUE INDEX "currencies_one_base_key" ON "currencies"("isBase") WHERE "isBase";
ALTER TABLE "currencies" ADD CONSTRAINT "currencies_code_check" CHECK ("code" ~ '^[A-Z]{3}$');
ALTER TABLE "currencies" ADD CONSTRAINT "currencies_decimals_check" CHECK ("decimals" BETWEEN 0 AND 4);

-- One pending request per target.
CREATE UNIQUE INDEX "approval_requests_one_pending_key" ON "approval_requests"("kind", "targetType", "targetKey")
    WHERE "status" = 'PENDING';
-- Only an approval or a rejection has a decider, never the requester; a rejection has a note.
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_decision_check"
    CHECK (("decidedById" IS NULL) = ("decidedAt" IS NULL)
        AND ("status" IN ('APPROVED', 'REJECTED')) = ("decidedAt" IS NOT NULL)
        AND ("decidedById" IS NULL OR "decidedById" <> "requesterId")
        AND ("status" <> 'REJECTED' OR "decisionNote" IS NOT NULL));

-- An account number is not repeated in one company (QT-59 k).
CREATE UNIQUE INDEX "cash_sources_company_account_number_key" ON "cash_sources"("companyId", "accountNumber")
    WHERE "accountNumber" IS NOT NULL;
-- A cash box has a maximum balance above 0; a bank source has a bank and an account number (QT-59).
ALTER TABLE "cash_sources" ADD CONSTRAINT "cash_sources_kind_check"
    CHECK (("kind" <> 'CASH' OR ("maxCashBalance" IS NOT NULL AND "maxCashBalance" > 0))
        AND ("kind" <> 'BANK' OR ("bankId" IS NOT NULL AND "accountNumber" IS NOT NULL)));
ALTER TABLE "cash_sources" ADD CONSTRAINT "cash_sources_amounts_check"
    CHECK (("minBalance" IS NULL OR "minBalance" >= 0) AND ("maxCashBalance" IS NULL OR "maxCashBalance" > 0));
