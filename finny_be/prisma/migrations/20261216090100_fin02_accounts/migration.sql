-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE', 'OTHER_INCOME', 'OTHER_EXPENSE', 'RESULT');

-- CreateEnum
CREATE TYPE "BalanceNature" AS ENUM ('DEBIT', 'CREDIT', 'BOTH');

-- CreateEnum
CREATE TYPE "ManualControlLevel" AS ENUM ('FREE', 'SENSITIVE', 'BLOCKED');

-- CreateEnum
CREATE TYPE "CatalogStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateTable
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "companyId" TEXT,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "nameEn" VARCHAR(255),
    "parentId" TEXT,
    "level" INTEGER NOT NULL,
    "type" "AccountType" NOT NULL,
    "balanceNature" "BalanceNature",
    "tracksPartner" BOOLEAN NOT NULL DEFAULT false,
    "tracksForeignCurrency" BOOLEAN NOT NULL DEFAULT false,
    "requiresEmployee" BOOLEAN NOT NULL DEFAULT false,
    "requiresDepartment" BOOLEAN NOT NULL DEFAULT false,
    "requiresProject" BOOLEAN NOT NULL DEFAULT false,
    "requiresExpenseItem" BOOLEAN NOT NULL DEFAULT false,
    "requiresCashSource" BOOLEAN NOT NULL DEFAULT false,
    "isForeignMonetaryItem" BOOLEAN NOT NULL DEFAULT false,
    "isStandard" BOOLEAN NOT NULL DEFAULT false,
    "postingLocked" BOOLEAN NOT NULL DEFAULT false,
    "unlockRegulationId" TEXT,
    "manualControlLevel" "ManualControlLevel" NOT NULL DEFAULT 'FREE',
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "accounts_parentId_companyId_idx" ON "accounts"("parentId", "companyId");

-- CreateIndex
CREATE INDEX "accounts_companyId_status_idx" ON "accounts"("companyId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "accounts_companyId_code_key" ON "accounts"("companyId", "code");

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

-- Shared accounts: one code in the whole group. Own accounts are unique per company (@@unique).
CREATE UNIQUE INDEX "accounts_shared_code_key" ON "accounts"("code") WHERE "companyId" IS NULL;

ALTER TABLE "accounts" ADD CONSTRAINT "accounts_code_check" CHECK ("code" ~ '^[0-9]+$');
-- A top account has level 1 and no parent; a company's own account always has a parent (QT-06).
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_level_check"
    CHECK ("level" >= 1 AND ("parentId" IS NULL) = ("level" = 1));
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_own_parent_check"
    CHECK ("companyId" IS NULL OR "parentId" IS NOT NULL);
