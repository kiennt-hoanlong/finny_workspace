-- FIN-02 UC 4.10, Bảng 4.10a dòng 4: the module of a voucher type, from the FIN-01 catalogue.
ALTER TABLE "voucher_types" ADD COLUMN "moduleCode" VARCHAR(20);

-- QT-46 e: turning "Cần đính kèm" on applies to documents dated from that day on.
ALTER TABLE "voucher_attachment_rules" ADD COLUMN "requiredSince" DATE;

-- QT-76: Phiếu kế toán, loaded by the system, module FIN-13, a custom form (QT-76 e, QT-45 c),
-- kept 10 years and used directly for the books (QT-44), with its shared attachment rule. A type
-- with this code already there is left as it is.
INSERT INTO "voucher_types" (
    "id", "code", "name", "moduleCode", "isCustomForm", "retention", "isDirectPosting", "isSystem",
    "defaultPrefix", "defaultResetCycle", "suggestedPattern", "suggestedSeqLength", "status",
    "updatedAt")
VALUES (
    gen_random_uuid()::text, 'PKT', 'Phiếu kế toán', 'FIN-13', true, 'TEN_YEARS'::"RetentionPeriod",
    true, true, 'PKT', 'YEARLY'::"NumberResetCycle", '{PREFIX}-{YYYY}-{SEQ}', 5,
    'ACTIVE'::"CatalogStatus", CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "voucher_attachment_rules" ("id", "voucherTypeId", "companyId", "attachmentRequired",
    "updatedAt")
SELECT gen_random_uuid()::text, "id", NULL, true, CURRENT_TIMESTAMP
FROM "voucher_types" WHERE "code" = 'PKT'
ON CONFLICT ("voucherTypeId", "companyId") DO NOTHING;
