-- FIN-03 QT-24.4 c, QT-24.2 b and e: the steps of a code change request whose deciders were told
-- that it is their turn. A step that waits elsewhere now moved by itself, because who holds its
-- role changed: it is told and logged once. Only adds a table: the backend before this one neither
-- reads nor writes it, and the 08:00 job records a request that backend sent or decided as told,
-- telling nobody twice.

CREATE TABLE "partner_code_change_turns" (
    "id" TEXT NOT NULL,
    "changeId" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "approverRole" "CompanyRole" NOT NULL,
    "companyId" TEXT NOT NULL,
    "toldAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "partner_code_change_turns_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "partner_code_change_turns_role_check"
        CHECK ("approverRole" IN ('CHIEF_ACCOUNTANT', 'CEO')),
    CONSTRAINT "partner_code_change_turns_seq_check" CHECK ("seq" > 0)
);

CREATE UNIQUE INDEX "partner_code_change_turns_changeId_seq_key"
    ON "partner_code_change_turns"("changeId", "seq");

ALTER TABLE "partner_code_change_turns"
    ADD CONSTRAINT "partner_code_change_turns_changeId_fkey"
    FOREIGN KEY ("changeId") REFERENCES "partner_code_changes"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "partner_code_change_turns"
    ADD CONSTRAINT "partner_code_change_turns_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "companies"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
