-- FIN-03 QT-27.1 d, QT-31 a: an account of a foreign partner at a bank outside the catalogue, which
-- names its bank and SWIFT code itself. Additive only: two nullable columns, a CHECK and a catalogue
-- row, so the previous backend keeps running on this schema.

-- AlterTable
ALTER TABLE "partner_bank_accounts" ADD COLUMN     "foreignBankName" TEXT,
ADD COLUMN     "foreignSwiftCode" TEXT;

-- Not expressible in schema.prisma.

-- A foreign bank has both its name and its SWIFT code, or the account is at a bank of the catalogue.
ALTER TABLE "partner_bank_accounts" ADD CONSTRAINT "partner_bank_accounts_foreign_bank_check"
    CHECK (("foreignBankName" IS NULL) = ("foreignSwiftCode" IS NULL));

-- The row "Ngân hàng nước ngoài" of the catalogue (code FOREIGN_BANK_CODE of @finny/shared). A code
-- already there keeps its row.
INSERT INTO "banks" ("id", "code", "name", "shortName", "updatedAt")
VALUES (gen_random_uuid()::text, 'FOREIGN', 'Ngân hàng nước ngoài', 'Ngân hàng nước ngoài', CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;
