-- FIN-03 QT-28 d: a row whose bank account is wrong still adds its partner, without the account, and
-- keeps what was wrong. Only two empty columns: the previous backend goes on without them, and its
-- rows with a wrong account end in error as before.

-- AlterTable
ALTER TABLE "partner_import_rows" ADD COLUMN     "accountColumn" TEXT,
ADD COLUMN     "accountFault" TEXT;
