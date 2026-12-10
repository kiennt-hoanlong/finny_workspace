-- FIN-03 P0-T16: a partner's default bank account, its inactive accounts, and the bank catalogue.
-- Additive only: two columns with defaults, an index, a CHECK and catalogue rows, so the previous
-- backend keeps running on this schema.
-- AlterTable
ALTER TABLE "partner_bank_accounts" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "isDefault" BOOLEAN NOT NULL DEFAULT false;

-- Not expressible in schema.prisma.

-- At most one default account per partner.
CREATE UNIQUE INDEX "partner_bank_accounts_one_default_key" ON "partner_bank_accounts" ("partnerId") WHERE "isDefault";

-- Only an active account is the default.
ALTER TABLE "partner_bank_accounts" ADD CONSTRAINT "partner_bank_accounts_default_active_check"
    CHECK (NOT "isDefault" OR "isActive");

-- The bank catalogue (Q8 of the FIN-03 plan). A migration rather than the seed: deploys do not run
-- the seed, and every environment needs the banks. Codes and short names of the VietQR bank list
-- (api.vietqr.io/v2/banks, read 2026-12-10), without its e-wallets and finance companies. A code
-- already there keeps its row.
INSERT INTO "banks" ("id", "code", "name", "updatedAt") VALUES
    (gen_random_uuid()::text, 'ICB', 'VietinBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'VCB', 'Vietcombank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'BIDV', 'BIDV', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'VBA', 'Agribank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'OCB', 'OCB', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'MB', 'MBBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'TCB', 'Techcombank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'ACB', 'ACB', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'VPB', 'VPBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'TPB', 'TPBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'STB', 'Sacombank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'HDB', 'HDBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'VCCB', 'VietCapitalBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'SCB', 'SCB', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'VIB', 'VIB', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'SHB', 'SHB', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'EIB', 'Eximbank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'MSB', 'MSB', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'CAKE', 'CAKE', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'Ubank', 'Ubank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'TIMO', 'Timo', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'SGICB', 'SaigonBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'BAB', 'BacABank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'PVCB', 'PVcomBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'PVDB', 'PVcomBank Pay', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'MBV', 'MBV', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'NCB', 'NCB', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'SHBVN', 'ShinhanBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'ABB', 'ABBANK', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'VAB', 'VietABank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'NAB', 'NamABank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'PGB', 'PGBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'VIETBANK', 'VietBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'BVB', 'BaoVietBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'SEAB', 'SeABank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'COOPBANK', 'COOPBANK', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'LPB', 'LPBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'KLB', 'KienLongBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'KBank', 'KBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'KEBHANAHN', 'KEBHANAHN', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'CUBHCM', 'CUBHCM', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'TNEX', 'TNEX', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'KEBHANAHCM', 'KEBHanaHCM', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'VBSP', 'VBSP', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'ICBC', 'ICBC', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'ESUN', 'ESUN', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'BSP', 'BSP', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'BOCHK', 'BOCHK', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'BNP HN', 'BNP HN', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'BIDC', 'BIDC', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'BNP HCM', 'BNP HCM', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'IVB', 'IndovinaBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'CBB', 'CBBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'CIMB', 'CIMB', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'DBS', 'DBSBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'Vikki', 'Vikki', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'GPB', 'GPBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'HLBVN', 'HongLeong', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'HSBC', 'HSBC', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'IBK - HN', 'IBKHN', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'IBK - HCM', 'IBKHCM', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'CITIBANK', 'Citibank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'NHB HN', 'Nonghyup', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'PBVN', 'PublicBank', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'SCVN', 'StandardChartered', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'UOB', 'UnitedOverseas', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'VRB', 'VRB', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'WVN', 'Woori', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'KBHN', 'KookminHN', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'KBHCM', 'KookminHCM', CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;
