-- FIN-02 Bảng 4.10c: the voucher types loaded at Release 0 besides Phiếu kế toán, which is already
-- there. No module (Bảng 4.10a dòng 4), kept 10 years and used directly for the books, numbered
-- PREFIX-YEAR-SEQUENCE by year, each with its shared attachment rule on (Bảng 4.10b). They are not
-- "isSystem": only Phiếu kế toán can never be stopped or deleted (4.10 3f).
-- A type with one of these codes already there, whatever its case, is left as it is with its rules.
WITH "added" AS (
    INSERT INTO "voucher_types" (
        "id", "code", "name", "tt99FormNo", "isCustomForm", "retention", "isDirectPosting",
        "isSystem", "defaultPrefix", "defaultResetCycle", "suggestedPattern",
        "suggestedSeqLength", "status", "updatedAt")
    SELECT
        gen_random_uuid()::text, seed."code", seed."name", seed."tt99FormNo", false,
        'TEN_YEARS'::"RetentionPeriod", true, false, seed."code", 'YEARLY'::"NumberResetCycle",
        '{PREFIX}-{YYYY}-{SEQ}', 5, 'ACTIVE'::"CatalogStatus", CURRENT_TIMESTAMP
    FROM (VALUES
        ('PT', 'Phiếu thu', '01-TT'),
        ('PC', 'Phiếu chi', '02-TT'),
        ('HDM', 'Hóa đơn mua', NULL),
        ('HDB', 'Hóa đơn bán', NULL),
        ('PCT', 'Phiếu chuyển tiền', NULL)
    ) AS seed ("code", "name", "tt99FormNo")
    ON CONFLICT DO NOTHING
    RETURNING "id"
)
INSERT INTO "voucher_attachment_rules" ("id", "voucherTypeId", "companyId", "attachmentRequired",
    "updatedAt")
SELECT gen_random_uuid()::text, "id", NULL, true, CURRENT_TIMESTAMP
FROM "added";
