-- FIN-03 P0-T14: code change requests go through their steps (UC 4.10). Additive only: two
-- columns with defaults, a column filled from the request it belongs to, an index, so the previous
-- backend keeps running on this schema. It never wrote a decision.

-- AlterTable
ALTER TABLE "partner_code_changes" ADD COLUMN     "misaCompanyIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "submitterRoles" "CompanyRole"[] DEFAULT ARRAY[]::"CompanyRole"[];

-- AlterTable: a decision made before this column was by the request's company, the only one that
-- decided then.
ALTER TABLE "partner_code_change_approvals" ADD COLUMN     "companyId" TEXT;

UPDATE "partner_code_change_approvals" AS "approval"
SET "companyId" = "change"."approverCompanyId"
FROM "partner_code_changes" AS "change"
WHERE "change"."id" = "approval"."changeId";

ALTER TABLE "partner_code_change_approvals" ALTER COLUMN "companyId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "partner_code_changes_oldCode_idx" ON "partner_code_changes"("oldCode");

-- AddForeignKey
ALTER TABLE "partner_code_change_approvals" ADD CONSTRAINT "partner_code_change_approvals_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
