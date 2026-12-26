-- FIN-01 QT-44.5 (TASK-1353): a payroll account request is confirmed by the head of the HR
-- department, or by the director when the record is that person's own. The confirming role is
-- kept in a column of its own; `approverCompanyId` keeps its meaning, the company the role is
-- held at.
CREATE TYPE "PayrollConfirmerRole" AS ENUM ('HR_HEAD', 'CEO');

ALTER TABLE "payroll_account_requests" ADD COLUMN "confirmerRole" "PayrollConfirmerRole";

-- A request fixed on the director keeps its director. One fixed on the chief accountant stays
-- empty: nobody holds that confirming role any more, so the substitute of QT-44.9 c decides it.
UPDATE "payroll_account_requests" SET "confirmerRole" = 'CEO' WHERE "approverRole" = 'CEO';

-- The backend before this release still reads `approverRole` as required, and this one no longer
-- writes it: the default keeps its rows readable there (docs/operations.md, section 5).
ALTER TABLE "payroll_account_requests" ALTER COLUMN "approverRole" SET DEFAULT 'CEO';
