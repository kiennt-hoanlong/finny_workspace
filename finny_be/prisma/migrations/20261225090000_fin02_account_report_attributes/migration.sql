-- FIN-02 Bảng 4.5: what the reports read of an account: how its rows are split by term, whether they
-- may read each account below it, and where its due dates come from. The defaults are constants, so
-- the table is not rewritten, and they stay: the previous backend, which does not know the columns,
-- keeps adding accounts. No value is set here: `node dist/seed-update.js` does, run by hand.

-- CreateEnum
CREATE TYPE "AccountTermSplit" AS ENUM ('NONE', 'SPLIT', 'SPLIT_WITH_CASH_EQUIVALENT');

-- CreateEnum
CREATE TYPE "AccountDueDateSource" AS ENUM ('PAYMENT_TERM_RECEIVABLE', 'PAYMENT_TERM_PAYABLE', 'PAYMENT_TERM_MANUAL', 'ALLOCATION_SCHEDULE', 'LOAN_REPAYMENT_SCHEDULE', 'TERM_DEPOSIT_LIST');

-- AlterTable
ALTER TABLE "accounts" ADD COLUMN     "balanceBySubAccount" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "dueDateSource" "AccountDueDateSource",
ADD COLUMN     "termSplit" "AccountTermSplit" NOT NULL DEFAULT 'NONE';
