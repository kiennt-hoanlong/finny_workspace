-- FIN-03 QT-08: at "Ngân hàng nước ngoài" an account is told apart by its SWIFT code and its number.
-- Every foreign bank shares one row of the catalogue, so the index on that row took one number at two
-- foreign banks for one account. Each index below holds its own kind of account. That DEUTDEFF and
-- DEUTDEFFXXX are one place is checked where an account is written (`partner-bank-account.rules.ts`).
-- The previous backend goes on: it writes under these two as under the one before, and a write that
-- breaks either is told by the same columns.

-- DropIndex
DROP INDEX "partner_bank_accounts_partnerId_bankId_accountNo_key";

-- CreateIndex
CREATE UNIQUE INDEX "partner_bank_accounts_partnerId_bankId_accountNo_key"
  ON "partner_bank_accounts"("partnerId", "bankId", "accountNo")
  WHERE "foreignSwiftCode" IS NULL;

-- CreateIndex
CREATE UNIQUE INDEX "partner_bank_accounts_partnerId_foreignSwiftCode_accountNo_key"
  ON "partner_bank_accounts"("partnerId", "foreignSwiftCode", "accountNo")
  WHERE "foreignSwiftCode" IS NOT NULL;

-- CreateIndex
CREATE INDEX "partner_bank_accounts_partnerId_idx" ON "partner_bank_accounts"("partnerId");
