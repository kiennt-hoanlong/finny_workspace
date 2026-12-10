-- FIN-03 P0-T09: merge suggestions, one pair of partners at a time (UC 4.9), and the code change
-- requests a merge closes (QT-13.6 a). Additive only: a new table, two enums and a nullable
-- column, so the previous backend keeps running on this schema.

-- CreateEnum
CREATE TYPE "PartnerMergeSuggestionStatus" AS ENUM ('PENDING', 'MERGED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PartnerMergeSuggestionOrigin" AS ENUM ('SYSTEM_SCAN', 'USER_SUGGESTED', 'CREATED_DESPITE_HINT');

-- AlterTable
ALTER TABLE "partner_code_changes" ADD COLUMN     "mergedIntoId" TEXT;

-- CreateTable
CREATE TABLE "partner_merge_suggestions" (
    "id" TEXT NOT NULL,
    "firstPartnerId" TEXT NOT NULL,
    "secondPartnerId" TEXT NOT NULL,
    "signals" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "origin" "PartnerMergeSuggestionOrigin" NOT NULL,
    "status" "PartnerMergeSuggestionStatus" NOT NULL DEFAULT 'PENDING',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "rejectReason" TEXT,
    "mergedElsewhereIntoId" TEXT,
    "keptPartnerId" TEXT,
    "verificationNote" TEXT,
    "movedVoucherCount" INTEGER,
    "mergedPartnerSnapshot" JSONB,
    "misaCompanyIds" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "partner_merge_suggestions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "partner_merge_suggestions_status_createdAt_idx" ON "partner_merge_suggestions"("status", "createdAt");

-- CreateIndex
CREATE INDEX "partner_merge_suggestions_firstPartnerId_idx" ON "partner_merge_suggestions"("firstPartnerId");

-- CreateIndex
CREATE INDEX "partner_merge_suggestions_secondPartnerId_idx" ON "partner_merge_suggestions"("secondPartnerId");

-- AddForeignKey
ALTER TABLE "partner_code_changes" ADD CONSTRAINT "partner_code_changes_mergedIntoId_fkey" FOREIGN KEY ("mergedIntoId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_merge_suggestions" ADD CONSTRAINT "partner_merge_suggestions_firstPartnerId_fkey" FOREIGN KEY ("firstPartnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_merge_suggestions" ADD CONSTRAINT "partner_merge_suggestions_secondPartnerId_fkey" FOREIGN KEY ("secondPartnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_merge_suggestions" ADD CONSTRAINT "partner_merge_suggestions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_merge_suggestions" ADD CONSTRAINT "partner_merge_suggestions_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_merge_suggestions" ADD CONSTRAINT "partner_merge_suggestions_mergedElsewhereIntoId_fkey" FOREIGN KEY ("mergedElsewhereIntoId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_merge_suggestions" ADD CONSTRAINT "partner_merge_suggestions_keptPartnerId_fkey" FOREIGN KEY ("keptPartnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Not expressible in schema.prisma.

-- A pair is two partners.
ALTER TABLE "partner_merge_suggestions" ADD CONSTRAINT "partner_merge_suggestions_pair_check"
    CHECK ("firstPartnerId" <> "secondPartnerId");

-- What each status carries. A rejection is a person's, with a reason, or the system's, naming the
-- partner kept by the merge that took one of the pair (QT-13.6 b).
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
        AND (("decidedById" IS NOT NULL AND "rejectReason" IS NOT NULL
                AND "mergedElsewhereIntoId" IS NULL)
            OR ("decidedById" IS NULL AND "rejectReason" IS NULL
                AND "mergedElsewhereIntoId" IS NOT NULL)))
);

-- At most one waiting suggestion per pair, in either order (QT-23 f). Creating a second one hits
-- this index, so two people suggesting the same pair at once still make one.
CREATE UNIQUE INDEX "partner_merge_suggestions_one_pending_pair_key" ON "partner_merge_suggestions"
    (LEAST("firstPartnerId", "secondPartnerId"), GREATEST("firstPartnerId", "secondPartnerId"))
    WHERE "status" = 'PENDING';

-- Only a rejected request names the partner its partner was merged into.
ALTER TABLE "partner_code_changes" ADD CONSTRAINT "partner_code_changes_merged_into_check"
    CHECK ("mergedIntoId" IS NULL OR "status" = 'REJECTED');
