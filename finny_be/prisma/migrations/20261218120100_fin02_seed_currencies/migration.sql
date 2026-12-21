-- FIN-02 UC 4.13 bước 1: VND is the base currency from the start (QT-52 b), with no decimals
-- (decided 18/12/2026, issue #25). A VND already there is left as it is.
INSERT INTO "currencies" ("code", "name", "decimals", "isBase", "status", "updatedAt")
VALUES ('VND', 'Đồng Việt Nam', 0, true, 'ACTIVE'::"CatalogStatus", CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;
