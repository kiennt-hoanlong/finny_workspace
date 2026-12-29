-- TASK-1419 (FIN-01 QT-21 l, Bảng 4.4 row 2): a posted line keeps the name its employee had when it
-- was posted, by the line of the audit log that last changed that name. Additive: the backend
-- before this one leaves the column empty.

-- AlterTable
ALTER TABLE "journal_entry_lines" ADD COLUMN "employeeNameLogSeq" INTEGER;

-- The lines posted so far, from the changes of name the log already holds. Safe to run again: see
-- docs/operations.md, mục 5.
WITH "found" AS (
  -- Who was on each line when an amendment found it.
  SELECT r."id" AS "revisionId", b ->> 'id' AS "lineId", b -> 'employee' ->> 'id' AS "employeeId"
  FROM "journal_entry_revisions" AS r
  CROSS JOIN LATERAL jsonb_array_elements(r."before" -> 'lines') AS b
  WHERE r."kind" = 'AMEND'
), "put_on" AS (
  -- The last amendment that found the line without the employee it has now: it put them there.
  SELECT line."id" AS "lineId", max(r."editedAt") AS "at"
  FROM "journal_entry_revisions" AS r
  JOIN "journal_entry_lines" AS line
    ON line."journalEntryId" = r."journalEntryId" AND line."employeeId" IS NOT NULL
  LEFT JOIN "found"
    ON "found"."revisionId" = r."id"
   AND "found"."lineId" = line."id"
   AND "found"."employeeId" = line."employeeId"
  WHERE r."kind" = 'AMEND' AND "found"."revisionId" IS NULL
  GROUP BY line."id"
), "first_posted" AS (
  -- An amendment moves `postedAt`: the first posting is on the first revision.
  SELECT "journalEntryId", min("previousPostedAt") AS "at"
  FROM "journal_entry_revisions"
  GROUP BY "journalEntryId"
), "renamed" AS (
  SELECT posted."id", max(a."seq") AS "seq"
  FROM "journal_entry_lines" AS posted
  JOIN "journal_entries" AS e ON e."id" = posted."journalEntryId" AND e."postedAt" IS NOT NULL
  LEFT JOIN "put_on" ON "put_on"."lineId" = posted."id"
  LEFT JOIN "first_posted" ON "first_posted"."journalEntryId" = e."id"
  JOIN "audit_logs" AS a
    ON a."objectType" = 'EMPLOYEE'
   AND a."objectId" = posted."employeeId"
   AND a."action" = 'UPDATE'
   AND a."before" ? 'fullName'
   AND a."occurredAt" <= COALESCE("put_on"."at", "first_posted"."at", e."postedAt")
  GROUP BY posted."id"
)
UPDATE "journal_entry_lines" AS l
SET "employeeNameLogSeq" = "renamed"."seq"
FROM "renamed"
WHERE l."id" = "renamed"."id"
  -- Empty, or left from the employee the line had before.
  AND NOT EXISTS (
    SELECT 1 FROM "audit_logs" AS own
    WHERE own."seq" = l."employeeNameLogSeq" AND own."objectId" = l."employeeId"
  );
