-- FIN-03 QT-17, QT-37: "Khách lẻ" comes with Finny. Its source is "Nạp sẵn", and nobody added it, so a
-- partner may have no creator. The partner itself is loaded by `node dist/seed-update.js`
-- (docs/operations.md mục 13), once the backend that knows the source runs: the previous one goes on,
-- as no row has the new value until then.

-- AlterEnum
ALTER TYPE "PartnerSource" ADD VALUE 'SEEDED';

-- AlterTable
ALTER TABLE "partners" ALTER COLUMN "createdById" DROP NOT NULL,
ALTER COLUMN "updatedById" DROP NOT NULL;
