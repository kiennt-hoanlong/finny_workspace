-- FIN-03 P0-T12: imports of partners from Excel, each row with its one result (UC 4.6, QT-15).
-- New tables, and a looser check on merge suggestions: the previous backend reads neither change.

-- CreateEnum
CREATE TYPE "PartnerImportSource" AS ENUM ('EXCEL', 'SYNC');

-- CreateEnum
CREATE TYPE "PartnerImportStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "PartnerImportRowResult" AS ENUM ('IMPORTED', 'ERROR', 'SKIPPED', 'PENDING');

-- CreateTable
CREATE TABLE "partner_imports" (
    "id" TEXT NOT NULL,
    "source" "PartnerImportSource" NOT NULL DEFAULT 'EXCEL',
    "fileName" TEXT,
    "externalSystem" TEXT,
    "status" "PartnerImportStatus" NOT NULL DEFAULT 'PENDING',
    "totalRows" INTEGER NOT NULL,
    "lastRowNumber" INTEGER NOT NULL,
    "failedAtRowNumber" INTEGER,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "partner_imports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partner_import_rows" (
    "id" TEXT NOT NULL,
    "importId" TEXT NOT NULL,
    "rowNumber" INTEGER NOT NULL,
    "cells" JSONB NOT NULL,
    "matchName" TEXT,
    "taxCode" TEXT,
    "identityNo" TEXT,
    "result" "PartnerImportRowResult",
    "reasonCode" TEXT,
    "reasonColumn" TEXT,
    "reasonValue" TEXT,
    "partnerId" TEXT,
    "isCodeAssigned" BOOLEAN NOT NULL DEFAULT false,
    "suggestions" JSONB NOT NULL DEFAULT '[]',
    "checkedAt" TIMESTAMP(3),
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "partner_import_rows_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "partner_imports_status_createdAt_idx" ON "partner_imports"("status", "createdAt");

-- CreateIndex
CREATE INDEX "partner_imports_createdAt_idx" ON "partner_imports"("createdAt");

-- CreateIndex
CREATE INDEX "partner_import_rows_result_idx" ON "partner_import_rows"("result");

-- CreateIndex
CREATE INDEX "partner_import_rows_partnerId_idx" ON "partner_import_rows"("partnerId");

-- CreateIndex
CREATE UNIQUE INDEX "partner_import_rows_importId_rowNumber_key" ON "partner_import_rows"("importId", "rowNumber");

-- AddForeignKey
ALTER TABLE "partner_imports" ADD CONSTRAINT "partner_imports_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_import_rows" ADD CONSTRAINT "partner_import_rows_importId_fkey" FOREIGN KEY ("importId") REFERENCES "partner_imports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_import_rows" ADD CONSTRAINT "partner_import_rows_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_import_rows" ADD CONSTRAINT "partner_import_rows_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- A file import has a file name; a failed one says where it stopped (UC 4.6 3a). Row numbers are
-- unique and from 1, so the last one is at least the count.
ALTER TABLE "partner_imports" ADD CONSTRAINT "partner_imports_rows_check"
    CHECK ("totalRows" >= 1 AND "lastRowNumber" >= "totalRows");
ALTER TABLE "partner_imports" ADD CONSTRAINT "partner_imports_file_check"
    CHECK ("source" <> 'EXCEL' OR "fileName" IS NOT NULL);
ALTER TABLE "partner_imports" ADD CONSTRAINT "partner_imports_failed_check"
    CHECK (("status" = 'FAILED') = ("failedAtRowNumber" IS NOT NULL));

-- A row not checked yet carries nothing; an imported row names its partner, a row in error its
-- reason; only a row that waited is decided by someone.
ALTER TABLE "partner_import_rows" ADD CONSTRAINT "partner_import_rows_number_check"
    CHECK ("rowNumber" >= 1);
ALTER TABLE "partner_import_rows" ADD CONSTRAINT "partner_import_rows_result_check" CHECK (
    ("result" IS NULL
        AND "checkedAt" IS NULL AND "reasonCode" IS NULL AND "partnerId" IS NULL
        AND "decidedById" IS NULL AND "decidedAt" IS NULL)
    OR ("result" = 'IMPORTED' AND "checkedAt" IS NOT NULL AND "partnerId" IS NOT NULL)
    OR ("result" = 'ERROR' AND "checkedAt" IS NOT NULL AND "reasonCode" IS NOT NULL
        AND "partnerId" IS NULL)
    OR ("result" IN ('SKIPPED', 'PENDING') AND "checkedAt" IS NOT NULL AND "reasonCode" IS NOT NULL)
);
ALTER TABLE "partner_import_rows" ADD CONSTRAINT "partner_import_rows_decided_check"
    CHECK (("decidedById" IS NULL) = ("decidedAt" IS NULL));

-- QT-22 e: an accountant who chose "Không phải, tạo mới" beside a hint remembers the pair at once,
-- as a suggestion they rejected without a reason. Only CREATED_DESPITE_HINT may lack the reason;
-- the rest of the rule is the one of 20261210075500_fin03_partner_merge_suggestions.
ALTER TABLE "partner_merge_suggestions" DROP CONSTRAINT "partner_merge_suggestions_status_check";
ALTER TABLE "partner_merge_suggestions" ADD CONSTRAINT "partner_merge_suggestions_status_check" CHECK (
    ("status" = 'PENDING'
        AND "decidedAt" IS NULL AND "decidedById" IS NULL AND "rejectReason" IS NULL
        AND "mergedElsewhereIntoId" IS NULL AND "keptPartnerId" IS NULL
        AND "verificationNote" IS NULL AND "movedVoucherCount" IS NULL
        AND "mergedPartnerSnapshot" IS NULL)
    OR ("status" = 'MERGED'
        AND "decidedAt" IS NOT NULL AND "decidedById" IS NOT NULL AND "rejectReason" IS NULL
        AND "mergedElsewhereIntoId" IS NULL
        AND "keptPartnerId" IS NOT NULL AND "keptPartnerId" IN ("firstPartnerId", "secondPartnerId")
        AND "movedVoucherCount" IS NOT NULL AND "movedVoucherCount" >= 0
        AND "mergedPartnerSnapshot" IS NOT NULL)
    OR ("status" = 'REJECTED'
        AND "decidedAt" IS NOT NULL AND "keptPartnerId" IS NULL AND "verificationNote" IS NULL
        AND "movedVoucherCount" IS NULL AND "mergedPartnerSnapshot" IS NULL
        AND (("decidedById" IS NOT NULL AND "mergedElsewhereIntoId" IS NULL
                AND ("rejectReason" IS NOT NULL OR "origin" = 'CREATED_DESPITE_HINT'))
            OR ("decidedById" IS NULL AND "rejectReason" IS NULL
                AND "mergedElsewhereIntoId" IS NOT NULL)))
);
