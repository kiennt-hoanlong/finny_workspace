-- TASK-1419 (FIN-01 QT-21 l, Bảng 4.4 row 2): a posted line keeps the name its employee had when it
-- was posted, by the line of the audit log that last changed that name. Additive: the backend
-- before this one leaves the column empty.

-- AlterTable
ALTER TABLE "journal_entry_lines" ADD COLUMN "employeeNameLogSeq" INTEGER;

-- The lines posted so far, from the changes of name the log already holds. Safe to run again: see
-- docs/operations.md, mục 5.
UPDATE "journal_entry_lines" AS l
SET "employeeNameLogSeq" = renamed."seq"
FROM (
  SELECT posted."id", max(a."seq") AS "seq"
  FROM "journal_entry_lines" AS posted
  JOIN "journal_entries" AS e ON e."id" = posted."journalEntryId" AND e."postedAt" IS NOT NULL
  JOIN "audit_logs" AS a
    ON a."objectType" = 'EMPLOYEE'
   AND a."objectId" = posted."employeeId"
   AND a."action" = 'UPDATE'
   AND a."before" ? 'fullName'
   -- An amendment moves `postedAt`: the first posting is on the first revision.
   AND a."occurredAt" <= COALESCE(
     (SELECT min(r."previousPostedAt") FROM "journal_entry_revisions" AS r
      WHERE r."journalEntryId" = e."id"),
     e."postedAt"
   )
  GROUP BY posted."id"
) AS renamed
WHERE l."id" = renamed."id"
  AND l."employeeNameLogSeq" IS NULL;
