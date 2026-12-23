-- FIN-02 QT-91 b: a preloaded row of B03 reads the cash lines of every cash account, so it names no
-- account. The backend before this one does not read the table.

-- AlterTable
ALTER TABLE "report_line_accounts" ALTER COLUMN "accountId" DROP NOT NULL;

-- Not expressible in schema.prisma: the account is missing exactly when the method needs none.
ALTER TABLE "report_line_accounts" ADD CONSTRAINT "report_line_accounts_account_check"
    CHECK (("accountId" IS NULL) = ("method" = 'CASH_FLOW_LINE'));
