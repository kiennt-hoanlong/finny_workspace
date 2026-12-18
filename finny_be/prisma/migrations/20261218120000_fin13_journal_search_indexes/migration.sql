-- FIN-13 routes 4.1 and 4.2: the search box of the books looks for its words anywhere in the entry
-- number, the document number and the description of an entry, whatever their case and Vietnamese
-- marks, through `fold_search_text` (FIN-03). A trigram index on the folded text lets such a
-- LIKE '%...%' use an index, and three of them let an OR of the three columns use a bitmap OR.
-- Indexes on an expression are not expressible in schema.prisma, which leaves them alone.
-- It only adds indexes, which the release before this one never needs.
CREATE INDEX "journal_entries_entry_number_search_idx"
    ON "journal_entries" USING gin (fold_search_text("entryNumber") gin_trgm_ops);

CREATE INDEX "journal_entries_document_number_search_idx"
    ON "journal_entries" USING gin (fold_search_text("documentNumber") gin_trgm_ops);

CREATE INDEX "journal_entries_description_search_idx"
    ON "journal_entries" USING gin (fold_search_text("description") gin_trgm_ops);
