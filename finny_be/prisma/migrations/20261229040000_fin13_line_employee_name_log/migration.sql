-- TASK-1419 (FIN-01 QT-21 l, Bảng 4.4 row 2): a posted line keeps the name its employee had when it
-- was posted, by the line of the audit log that last changed that name. Additive: the backend
-- before this one leaves the column empty.

-- AlterTable
ALTER TABLE "journal_entry_lines" ADD COLUMN "employeeNameLogSeq" INTEGER;
