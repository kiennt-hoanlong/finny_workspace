-- CreateEnum
CREATE TYPE "MisaTransferMode" AS ENUM ('TRANSFER', 'NO_TRANSFER');

-- CreateEnum
CREATE TYPE "MisaChoiceStatus" AS ENUM ('NOT_CHOSEN', 'USING_SUGGESTION', 'CUSTOM');

-- CreateTable
CREATE TABLE "misa_accounts" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "parentId" TEXT,
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "misa_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "misa_mapping_rules" (
    "id" TEXT NOT NULL,
    "companyId" TEXT,
    "accountId" TEXT NOT NULL,
    "transferMode" "MisaTransferMode" NOT NULL,
    "misaAccountId" TEXT,
    "suggestedMisaCode" VARCHAR(20),
    "suggestedTransferMode" "MisaTransferMode",
    "choiceStatus" "MisaChoiceStatus" NOT NULL DEFAULT 'NOT_CHOSEN',
    "chosenById" TEXT,
    "chosenAt" TIMESTAMP(3),
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "firstUsedAt" TIMESTAMP(3),
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "priority" INTEGER NOT NULL DEFAULT 1,
    "expenseItemId" TEXT,
    "departmentId" TEXT,
    "partnerId" TEXT,
    "currencyCode" CHAR(3),
    "conditionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "misa_mapping_rules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "misa_accounts_code_key" ON "misa_accounts"("code");

-- CreateIndex
CREATE INDEX "misa_mapping_rules_accountId_idx" ON "misa_mapping_rules"("accountId");

-- CreateIndex
CREATE INDEX "misa_mapping_rules_misaAccountId_idx" ON "misa_mapping_rules"("misaAccountId");

-- CreateIndex
-- NULL counted as equal (not expressible in schema.prisma).
CREATE UNIQUE INDEX "misa_mapping_rules_condition_key" ON "misa_mapping_rules"("companyId", "accountId", "expenseItemId", "departmentId", "partnerId", "currencyCode", "priority", "effectiveFrom") NULLS NOT DISTINCT;

-- AddForeignKey
ALTER TABLE "misa_accounts" ADD CONSTRAINT "misa_accounts_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "misa_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_mapping_rules" ADD CONSTRAINT "misa_mapping_rules_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_mapping_rules" ADD CONSTRAINT "misa_mapping_rules_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_mapping_rules" ADD CONSTRAINT "misa_mapping_rules_misaAccountId_fkey" FOREIGN KEY ("misaAccountId") REFERENCES "misa_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_mapping_rules" ADD CONSTRAINT "misa_mapping_rules_chosenById_fkey" FOREIGN KEY ("chosenById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_mapping_rules" ADD CONSTRAINT "misa_mapping_rules_expenseItemId_fkey" FOREIGN KEY ("expenseItemId") REFERENCES "expense_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_mapping_rules" ADD CONSTRAINT "misa_mapping_rules_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_mapping_rules" ADD CONSTRAINT "misa_mapping_rules_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_mapping_rules" ADD CONSTRAINT "misa_mapping_rules_currencyCode_fkey" FOREIGN KEY ("currencyCode") REFERENCES "currencies"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

-- One default rule per account, scope and start date (QT-28 c).
CREATE UNIQUE INDEX "misa_mapping_rules_one_default_key" ON "misa_mapping_rules"("companyId", "accountId", "effectiveFrom")
    NULLS NOT DISTINCT WHERE "isDefault";
-- A default rule has no condition (4.6 ngoại lệ 3b). A transfer names its MISA account unless
-- the rule still waits for a choice (4a); "Không chuyển" names none.
ALTER TABLE "misa_mapping_rules" ADD CONSTRAINT "misa_mapping_rules_default_check"
    CHECK (NOT "isDefault" OR ("expenseItemId" IS NULL AND "departmentId" IS NULL
        AND "partnerId" IS NULL AND "currencyCode" IS NULL));
ALTER TABLE "misa_mapping_rules" ADD CONSTRAINT "misa_mapping_rules_target_check"
    CHECK (("transferMode" = 'TRANSFER' AND ("misaAccountId" IS NOT NULL OR "choiceStatus" = 'NOT_CHOSEN'))
        OR ("transferMode" = 'NO_TRANSFER' AND "misaAccountId" IS NULL));
ALTER TABLE "misa_mapping_rules" ADD CONSTRAINT "misa_mapping_rules_values_check"
    CHECK (("chosenById" IS NULL) = ("chosenAt" IS NULL)
        AND ("effectiveTo" IS NULL OR "effectiveTo" >= "effectiveFrom") AND "priority" >= 1);
