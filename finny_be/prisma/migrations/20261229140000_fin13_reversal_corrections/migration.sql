-- FIN-13 UC 4.5 (issue #77): a reversal is amended and cancelled as any posted entry. Cancelled, it
-- leaves the books and the entry it turned around is posted again, to be reversed once more later.
-- So an entry has one reversal in force at most, and may go back from REVERSED to POSTED when it
-- has none. The backend before this one keeps working: it only ever makes a first reversal, and
-- never cancels one.

-- DropIndex
DROP INDEX "journal_entries_reversesEntryId_key";

-- CreateIndex
CREATE INDEX "journal_entries_reversesEntryId_idx" ON "journal_entries"("reversesEntryId");

-- ---------------------------------------------------------------------------------------------
-- Not expressible in schema.prisma.
-- ---------------------------------------------------------------------------------------------

-- A cancelled reversal keeps its link to the entry it turned around, and does not count.
CREATE UNIQUE INDEX "journal_entries_reversal_in_force_key"
    ON "journal_entries" ("reversesEntryId")
    WHERE "status" <> 'CANCELLED';

-- QT-20, QT-63, UC 4.5: a numbered entry is never deleted; its status moves DRAFT -> POSTED ->
-- REVERSED or CANCELLED, and back from REVERSED to POSTED once its reversal is cancelled; what
-- identifies an entry that left draft never changes. The trigger that calls it stays as it is.
CREATE OR REPLACE FUNCTION "journal_entries_guard"() RETURNS trigger AS $$
DECLARE
    changed TEXT;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD."entryNumber" IS NOT NULL THEN
            RAISE EXCEPTION 'journal_entries: entry % is numbered and cannot be deleted', OLD."entryNumber"
                USING ERRCODE = 'integrity_constraint_violation';
        END IF;
        RETURN OLD;
    END IF;

    IF NEW."status" <> OLD."status" AND NOT (
        (OLD."status" = 'DRAFT' AND NEW."status" = 'POSTED')
        OR (OLD."status" = 'POSTED' AND NEW."status" IN ('REVERSED', 'CANCELLED'))
        OR (OLD."status" = 'REVERSED' AND NEW."status" = 'POSTED')
    ) THEN
        RAISE EXCEPTION 'journal_entries: the status cannot go from % to %', OLD."status", NEW."status"
            USING ERRCODE = 'integrity_constraint_violation';
    END IF;

    IF OLD."status" = 'REVERSED' AND NEW."status" = 'POSTED' AND EXISTS (
        SELECT 1 FROM "journal_entries" AS "reversal"
        WHERE "reversal"."reversesEntryId" = OLD."id" AND "reversal"."status" <> 'CANCELLED'
    ) THEN
        RAISE EXCEPTION 'journal_entries: entry % still has its reversal', OLD."entryNumber"
            USING ERRCODE = 'integrity_constraint_violation';
    END IF;

    IF OLD."status" <> 'DRAFT' THEN
        changed := concat_ws(', ',
            CASE WHEN NEW."companyId" IS DISTINCT FROM OLD."companyId" THEN 'companyId' END,
            CASE WHEN NEW."kind" IS DISTINCT FROM OLD."kind" THEN 'kind' END,
            CASE WHEN NEW."origin" IS DISTINCT FROM OLD."origin" THEN 'origin' END,
            CASE WHEN NEW."reversesEntryId" IS DISTINCT FROM OLD."reversesEntryId" THEN 'reversesEntryId' END,
            CASE WHEN NEW."entryNumber" IS DISTINCT FROM OLD."entryNumber" THEN 'entryNumber' END,
            CASE WHEN NEW."entryNumberSeq" IS DISTINCT FROM OLD."entryNumberSeq" THEN 'entryNumberSeq' END,
            CASE WHEN NEW."fiscalYearId" IS DISTINCT FROM OLD."fiscalYearId" THEN 'fiscalYearId' END,
            CASE WHEN NEW."documentTypeId" IS DISTINCT FROM OLD."documentTypeId" THEN 'documentTypeId' END,
            CASE WHEN NEW."documentNumber" IS DISTINCT FROM OLD."documentNumber" THEN 'documentNumber' END,
            CASE WHEN NEW."documentNumberSource" IS DISTINCT FROM OLD."documentNumberSource" THEN 'documentNumberSource' END,
            CASE WHEN NEW."documentCycleKey" IS DISTINCT FROM OLD."documentCycleKey" THEN 'documentCycleKey' END);
        IF changed <> '' THEN
            RAISE EXCEPTION 'journal_entries: % cannot change once the entry has left draft', changed
                USING ERRCODE = 'integrity_constraint_violation';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
