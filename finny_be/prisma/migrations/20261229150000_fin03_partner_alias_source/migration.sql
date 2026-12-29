-- FIN-03 UC 4.3 step 5: "Tên gọi khác" says how the partner came by each name, and only a name kept
-- by "Dùng đối tác này" is taken off by hand. The default is a constant, so the table is not
-- rewritten, and it stays: the previous backend, which does not know the column, keeps writing.

-- CreateEnum
CREATE TYPE "PartnerAliasSource" AS ENUM ('USED', 'MERGED', 'RENAMED');

-- AlterTable
ALTER TABLE "partner_aliases" ADD COLUMN     "source" "PartnerAliasSource" NOT NULL DEFAULT 'USED';

-- The names a merge brought. One request wrote both lines of the log, the one of the alias and the
-- one of the merge into its partner. Every other alias is one of "Dùng đối tác này", on a form or on
-- an import row: nothing else added any until now.
UPDATE "partner_aliases" AS p
SET "source" = 'MERGED'
WHERE EXISTS (
  SELECT 1
  FROM "audit_logs" AS a
  JOIN "audit_logs" AS m ON m."traceId" = a."traceId"
  WHERE a."objectType" = 'PARTNER_ALIAS'
    AND a."objectId" = p."id"
    AND a."action" = 'CREATE'
    AND m."objectType" = 'PARTNER_MERGE_SUGGESTION'
    AND m."action" = 'APPROVE'
    AND m."after" ->> 'keptPartnerId' = p."partnerId"
);
