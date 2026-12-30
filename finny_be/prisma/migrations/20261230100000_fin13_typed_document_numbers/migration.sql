-- FIN-13 QT-09 c (issue #77): two entries of different partners may carry the same typed document
-- number, such as the invoices two suppliers number alike. Which entries share a partner is on their
-- lines, out of reach of an index: the backend checks a typed number while it holds the books of the
-- company, one posting at a time. The index keeps what still holds for every partner: a number the
-- system gave is on one entry made by hand, for good (QT-10 f).
--
-- The backend before this one keeps working: it refuses every repeated number that is typed itself,
-- under the same hold. What it left to the old index is a number the system gives that someone typed
-- before: it now puts that number on both. docs/operations.md says how to find those entries after a
-- rollback to it.
--
-- Not expressible in schema.prisma.
DROP INDEX "journal_entries_document_number_key";

CREATE UNIQUE INDEX "journal_entries_system_document_number_key"
    ON "journal_entries" ("companyId", "documentTypeId", "documentCycleKey", "documentNumber")
    WHERE "origin" = 'MANUAL'
        AND "documentNumberSource" = 'SYSTEM'
        AND "status" IN ('POSTED', 'REVERSED', 'CANCELLED');
