-- FIN-01 QT-43.8: marks the record of someone who left before the group used Finny. No record
-- already there is one, and the backend before this one does not read the column, so it only gets
-- a default.

-- AlterTable
ALTER TABLE "employees" ADD COLUMN "isPriorLeaver" BOOLEAN NOT NULL DEFAULT false;
