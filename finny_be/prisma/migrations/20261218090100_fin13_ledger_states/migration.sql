-- FIN-13: the row a transaction locks before it writes to the books of a company, so that two of
-- them never write at the same time. Only adds a table: the backend before this one does not know
-- it. A company created later gets its row with its first write (`LedgerWriteService`).

CREATE TABLE "ledger_states" (
    "companyId" TEXT NOT NULL,
    "lastMisaExportNo" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ledger_states_pkey" PRIMARY KEY ("companyId"),
    CONSTRAINT "ledger_states_lastMisaExportNo_check" CHECK ("lastMisaExportNo" >= 0)
);

ALTER TABLE "ledger_states"
    ADD CONSTRAINT "ledger_states_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "companies"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "ledger_states" ("companyId", "updatedAt")
SELECT "id", CURRENT_TIMESTAMP FROM "companies";
