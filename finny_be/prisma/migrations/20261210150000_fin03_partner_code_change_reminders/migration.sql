-- FIN-03 QT-24.4 and QT-24.2 e: the reminders sent for a code change step that waits too long, and
-- when the chief accountant step passed to the CEO step after two of them nobody answered.
-- Only adds: the backend before this one neither reads nor writes either.

ALTER TABLE "partner_code_changes" ADD COLUMN "chiefAccountantPassedAt" TIMESTAMP(3);

CREATE TABLE "partner_code_change_reminders" (
    "id" TEXT NOT NULL,
    "changeId" TEXT NOT NULL,
    "approverRole" "CompanyRole" NOT NULL,
    "seq" INTEGER NOT NULL,
    "waitedDays" INTEGER NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "partner_code_change_reminders_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "partner_code_change_reminders_role_check"
        CHECK ("approverRole" IN ('CHIEF_ACCOUNTANT', 'CEO')),
    CONSTRAINT "partner_code_change_reminders_count_check" CHECK ("seq" > 0 AND "waitedDays" > 0)
);

CREATE UNIQUE INDEX "partner_code_change_reminders_changeId_approverRole_seq_key"
    ON "partner_code_change_reminders"("changeId", "approverRole", "seq");

ALTER TABLE "partner_code_change_reminders"
    ADD CONSTRAINT "partner_code_change_reminders_changeId_fkey"
    FOREIGN KEY ("changeId") REFERENCES "partner_code_changes"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
