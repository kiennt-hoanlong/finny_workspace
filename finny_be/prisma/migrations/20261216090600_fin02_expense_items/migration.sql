-- CreateEnum
CREATE TYPE "ExpenseNature" AS ENUM ('DIRECT_SERVICE', 'SELLING', 'ADMIN', 'OTHER');

-- CreateEnum
CREATE TYPE "CostElement" AS ENUM ('DIRECT_MATERIAL', 'DIRECT_LABOR', 'OVERHEAD');

-- CreateEnum
CREATE TYPE "ExpenseItemStatus" AS ENUM ('NOT_ACTIVATED', 'ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "DocumentRequiredAt" AS ENUM ('ON_SUBMIT', 'ON_POSTING');

-- CreateTable
CREATE TABLE "expense_items" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "nameFold" TEXT NOT NULL,
    "parentId" TEXT,
    "level" INTEGER NOT NULL,
    "nature" "ExpenseNature" NOT NULL,
    "costElement" "CostElement",
    "suggestedAccountId" TEXT,
    "isDeductible" BOOLEAN NOT NULL DEFAULT true,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "legalBasis" TEXT,
    "deductionCondition" TEXT,
    "status" "ExpenseItemStatus" NOT NULL DEFAULT 'NOT_ACTIVATED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "expense_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_item_documents" (
    "id" TEXT NOT NULL,
    "expenseItemId" TEXT NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "requiredAt" "DocumentRequiredAt",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "expense_item_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "expense_items_code_key" ON "expense_items"("code");

-- CreateIndex
CREATE UNIQUE INDEX "expense_items_nameFold_key" ON "expense_items"("nameFold");

-- CreateIndex
CREATE INDEX "expense_items_parentId_idx" ON "expense_items"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "expense_item_documents_expenseItemId_name_key" ON "expense_item_documents"("expenseItemId", "name");

-- AddForeignKey
ALTER TABLE "expense_items" ADD CONSTRAINT "expense_items_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "expense_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_items" ADD CONSTRAINT "expense_items_suggestedAccountId_fkey" FOREIGN KEY ("suggestedAccountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_item_documents" ADD CONSTRAINT "expense_item_documents_expenseItemId_fkey" FOREIGN KEY ("expenseItemId") REFERENCES "expense_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

-- Two levels: a group has no parent, an item has one. Only a direct service item has a cost element.
ALTER TABLE "expense_items" ADD CONSTRAINT "expense_items_level_check"
    CHECK ("level" IN (1, 2) AND ("parentId" IS NULL) = ("level" = 1));
ALTER TABLE "expense_items" ADD CONSTRAINT "expense_items_cost_element_check"
    CHECK ("costElement" IS NULL OR "nature" = 'DIRECT_SERVICE');

-- When a required document is needed is set exactly for required documents.
ALTER TABLE "expense_item_documents" ADD CONSTRAINT "expense_item_documents_required_at_check"
    CHECK (("requiredAt" IS NOT NULL) = "isRequired");
