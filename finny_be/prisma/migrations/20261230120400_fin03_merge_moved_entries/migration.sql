-- "Lịch sử gộp" of a partner (FIN-03 UC 4.3 step 6) lists the vouchers a merge moved, not only how many.
-- The default is a constant, so the table is not rewritten, and it stays: the previous backend, which
-- does not know the column, keeps writing. A merge it confirms shows the count alone.

-- AlterTable
ALTER TABLE "partner_merge_suggestions" ADD COLUMN     "movedEntryIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- The merges confirmed until now. One request wrote the line of the merge and one line for each draft
-- it moved, from the partner merged to the one kept.
UPDATE "partner_merge_suggestions" AS s
SET "movedEntryIds" = moved."entryIds"
FROM (
  SELECT m."objectId" AS "suggestionId", array_agg(e."objectId" ORDER BY e."seq") AS "entryIds"
  FROM "audit_logs" AS m
  JOIN "audit_logs" AS e ON e."traceId" = m."traceId"
  WHERE m."objectType" = 'PARTNER_MERGE_SUGGESTION'
    AND m."action" = 'APPROVE'
    AND e."objectType" = 'JOURNAL_ENTRY'
    AND e."action" = 'UPDATE'
    AND e."before" ->> 'partnerId' = m."after" ->> 'mergedPartnerId'
    AND e."after" ->> 'partnerId' = m."after" ->> 'keptPartnerId'
  GROUP BY m."objectId"
) AS moved
WHERE s."id" = moved."suggestionId";
