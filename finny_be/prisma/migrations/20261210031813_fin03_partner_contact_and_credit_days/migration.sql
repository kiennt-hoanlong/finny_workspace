-- FIN-03: a partner's contact person and default credit term (B5 and B6 of the partner form).
-- Additive only: a nullable column and a column with a default, so the previous backend keeps
-- running on this schema.
-- AlterTable
ALTER TABLE "partners" ADD COLUMN     "contactName" TEXT,
ADD COLUMN     "creditDays" INTEGER NOT NULL DEFAULT 0;

-- Not expressible in schema.prisma.

ALTER TABLE "partners" ADD CONSTRAINT "partners_credit_days_check" CHECK ("creditDays" >= 0);
