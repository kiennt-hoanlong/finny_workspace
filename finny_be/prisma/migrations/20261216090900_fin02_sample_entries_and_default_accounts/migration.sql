-- CreateEnum
CREATE TYPE "EntryAmountMethod" AS ENUM ('GOODS_AMOUNT', 'VAT_AMOUNT', 'TOTAL_PAYMENT', 'PRINCIPAL', 'GAIN', 'LOSS', 'MANUAL');

-- CreateEnum
CREATE TYPE "TransactionKind" AS ENUM ('CUSTOMER_RECEIPT', 'SUPPLIER_PAYMENT', 'ADVANCE', 'ADVANCE_SETTLEMENT', 'TAX_PAYMENT', 'INTERNAL_TRANSFER', 'OTHER_RECEIPT', 'OTHER_PAYMENT');

-- CreateEnum
CREATE TYPE "EntryLineRole" AS ENUM ('CASH', 'PAYABLE', 'RECEIVABLE', 'ADVANCE', 'INPUT_VAT', 'OUTPUT_VAT', 'REVENUE', 'REVENUE_DEDUCTION', 'EXPENSE', 'FX_GAIN', 'FX_LOSS');

-- CreateEnum
CREATE TYPE "EntrySide" AS ENUM ('DEBIT', 'CREDIT');

-- CreateTable
CREATE TABLE "sample_entries" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "voucherTypeId" TEXT,
    "expenseItemId" TEXT,
    "description" TEXT,
    "keywords" TEXT,
    "isSeeded" BOOLEAN NOT NULL DEFAULT false,
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sample_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sample_entry_lines" (
    "id" TEXT NOT NULL,
    "sampleEntryId" TEXT NOT NULL,
    "lineNo" INTEGER NOT NULL,
    "debitAccountId" TEXT NOT NULL,
    "creditAccountId" TEXT NOT NULL,
    "amountMethod" "EntryAmountMethod",
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sample_entry_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "default_accounts" (
    "id" TEXT NOT NULL,
    "companyId" TEXT,
    "voucherTypeId" TEXT,
    "transactionKind" "TransactionKind",
    "lineRole" "EntryLineRole" NOT NULL,
    "side" "EntrySide" NOT NULL,
    "accountId" TEXT NOT NULL,
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "default_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sample_entries_code_key" ON "sample_entries"("code");

-- CreateIndex
CREATE UNIQUE INDEX "sample_entry_lines_sampleEntryId_lineNo_key" ON "sample_entry_lines"("sampleEntryId", "lineNo");

-- CreateIndex
-- NULL counted as equal (not expressible in schema.prisma).
CREATE UNIQUE INDEX "default_accounts_scope_key" ON "default_accounts"("companyId", "voucherTypeId", "transactionKind", "lineRole") NULLS NOT DISTINCT;

-- AddForeignKey
ALTER TABLE "sample_entries" ADD CONSTRAINT "sample_entries_voucherTypeId_fkey" FOREIGN KEY ("voucherTypeId") REFERENCES "voucher_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sample_entries" ADD CONSTRAINT "sample_entries_expenseItemId_fkey" FOREIGN KEY ("expenseItemId") REFERENCES "expense_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sample_entry_lines" ADD CONSTRAINT "sample_entry_lines_sampleEntryId_fkey" FOREIGN KEY ("sampleEntryId") REFERENCES "sample_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sample_entry_lines" ADD CONSTRAINT "sample_entry_lines_debitAccountId_fkey" FOREIGN KEY ("debitAccountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sample_entry_lines" ADD CONSTRAINT "sample_entry_lines_creditAccountId_fkey" FOREIGN KEY ("creditAccountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "default_accounts" ADD CONSTRAINT "default_accounts_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "default_accounts" ADD CONSTRAINT "default_accounts_voucherTypeId_fkey" FOREIGN KEY ("voucherTypeId") REFERENCES "voucher_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "default_accounts" ADD CONSTRAINT "default_accounts_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

ALTER TABLE "sample_entry_lines" ADD CONSTRAINT "sample_entry_lines_line_no_check" CHECK ("lineNo" >= 1);
