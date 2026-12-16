-- CreateEnum
CREATE TYPE "RetentionPeriod" AS ENUM ('FIVE_YEARS', 'TEN_YEARS', 'PERMANENT');

-- CreateEnum
CREATE TYPE "NumberResetCycle" AS ENUM ('YEARLY', 'MONTHLY', 'NEVER');

-- CreateEnum
CREATE TYPE "NumberingChoiceStatus" AS ENUM ('SUGGESTED', 'CUSTOM');

-- CreateTable
CREATE TABLE "voucher_types" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "tt99FormNo" VARCHAR(20),
    "isCustomForm" BOOLEAN NOT NULL DEFAULT false,
    "retention" "RetentionPeriod" NOT NULL,
    "isDirectPosting" BOOLEAN NOT NULL DEFAULT false,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "defaultPrefix" VARCHAR(10),
    "defaultResetCycle" "NumberResetCycle" NOT NULL DEFAULT 'YEARLY',
    "suggestedPattern" VARCHAR(60),
    "suggestedSeqLength" INTEGER,
    "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_attachment_rules" (
    "id" TEXT NOT NULL,
    "voucherTypeId" TEXT NOT NULL,
    "companyId" TEXT,
    "attachmentRequired" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_attachment_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "numbering_rules" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "voucherTypeId" TEXT,
    "prefix" VARCHAR(10),
    "pattern" VARCHAR(60) NOT NULL,
    "seqLength" INTEGER NOT NULL,
    "resetCycle" "NumberResetCycle" NOT NULL,
    "startNumber" INTEGER NOT NULL DEFAULT 1,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "choiceStatus" "NumberingChoiceStatus" NOT NULL DEFAULT 'CUSTOM',
    "lockedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "numbering_rules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "voucher_types_code_key" ON "voucher_types"("code");

-- CreateIndex
-- NULL counted as equal (not expressible in schema.prisma).
CREATE UNIQUE INDEX "voucher_attachment_rules_voucherTypeId_companyId_key" ON "voucher_attachment_rules"("voucherTypeId", "companyId") NULLS NOT DISTINCT;

-- CreateIndex
-- NULL counted as equal (not expressible in schema.prisma).
CREATE UNIQUE INDEX "numbering_rules_companyId_voucherTypeId_effectiveFrom_key" ON "numbering_rules"("companyId", "voucherTypeId", "effectiveFrom") NULLS NOT DISTINCT;

-- AddForeignKey
ALTER TABLE "voucher_attachment_rules" ADD CONSTRAINT "voucher_attachment_rules_voucherTypeId_fkey" FOREIGN KEY ("voucherTypeId") REFERENCES "voucher_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_attachment_rules" ADD CONSTRAINT "voucher_attachment_rules_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "numbering_rules" ADD CONSTRAINT "numbering_rules_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "numbering_rules" ADD CONSTRAINT "numbering_rules_voucherTypeId_fkey" FOREIGN KEY ("voucherTypeId") REFERENCES "voucher_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

ALTER TABLE "voucher_types" ADD CONSTRAINT "voucher_types_numbering_check"
    CHECK ("suggestedSeqLength" IS NULL OR "suggestedSeqLength" BETWEEN 3 AND 10);
-- A type used directly for the books is kept 10 years or more (QT-44).
ALTER TABLE "voucher_types" ADD CONSTRAINT "voucher_types_retention_check"
    CHECK (NOT "isDirectPosting" OR "retention" <> 'FIVE_YEARS');

ALTER TABLE "numbering_rules" ADD CONSTRAINT "numbering_rules_values_check"
    CHECK ("seqLength" BETWEEN 3 AND 10 AND "startNumber" >= 1
        AND ("effectiveTo" IS NULL OR "effectiveTo" >= "effectiveFrom"));
