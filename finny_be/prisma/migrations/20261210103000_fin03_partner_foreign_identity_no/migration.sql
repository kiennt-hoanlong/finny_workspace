-- FIN-03 P0-T06.8, P0-T08: a partner can be foreign (QT-04) and an individual has an ID number
-- (table 4.2, field 16); several partners can stand for one of our companies until they are merged
-- (QT-06 b). Additive for the previous backend: two columns with defaults, and an index that no
-- longer refuses a second partner of a company, which that backend only reported as a conflict.

-- AlterTable
ALTER TABLE "partners" ADD COLUMN     "identityNo" TEXT,
ADD COLUMN     "isForeign" BOOLEAN NOT NULL DEFAULT false;

-- DropIndex
DROP INDEX "partners_internalCompanyId_key";

-- CreateIndex
CREATE INDEX "partners_identityNo_idx" ON "partners"("identityNo");

-- CreateIndex
CREATE INDEX "partners_internalCompanyId_idx" ON "partners"("internalCompanyId");
