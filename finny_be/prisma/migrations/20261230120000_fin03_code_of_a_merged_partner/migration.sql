-- FIN-03 QT-01, the first exception (UC 4.10 3a): through a code change, the partner a merge kept may
-- take the code of the partner merged into it, which goes on carrying it on its old entries and in
-- the history of merges. A code is then unique among the partners not merged away; that nobody else
-- takes the code of a merged one is checked wherever a code is written, as for an old code
-- (`partner-codes.ts`). The previous backend goes on: it gives no partner a code another one carries,
-- merged or not, and one new code saved twice at the same moment still meets the index below.

-- DropIndex
DROP INDEX "partners_code_key";

-- CreateIndex
CREATE UNIQUE INDEX "partners_code_key" ON "partners"("code") WHERE "status" <> 'MERGED';

-- CreateIndex
CREATE INDEX "partners_code_idx" ON "partners"("code");
