-- FIN-03 P0-T20: a partner's short name, the other names it is known by (aliases), and how it
-- came into the directory, so a search finds a partner by any of its names and the list filters by
-- source. Additive only: a nullable column, a column with a default and a new table, so the
-- previous backend keeps running on this schema.
-- CreateEnum
CREATE TYPE "PartnerSource" AS ENUM ('MANUAL', 'EXCEL');

-- AlterTable
ALTER TABLE "partners" ADD COLUMN     "shortName" TEXT,
ADD COLUMN     "source" "PartnerSource" NOT NULL DEFAULT 'MANUAL';

-- CreateTable
CREATE TABLE "partner_aliases" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "partner_aliases_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "partner_aliases_partnerId_nameKey_key" ON "partner_aliases"("partnerId", "nameKey");

-- AddForeignKey
ALTER TABLE "partner_aliases" ADD CONSTRAINT "partner_aliases_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_aliases" ADD CONSTRAINT "partner_aliases_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

