-- FIN-03: B5, B6 and P0-T16 read again against table 4.2 and QT-31 before they reached develop.
-- A partner has two default credit terms, receivable and payable, and either may be none (field 15
-- of table 4.2, QT-09): not one term of 0 days. A bank has a full name, a short name and a SWIFT
-- code (QT-31 a). None of B5, B6 or P0-T16 is released yet: the previous backend reads neither
-- "creditDays" nor the bank columns, so dropping "creditDays" needs no second release.

-- AlterTable
ALTER TABLE "partners" DROP CONSTRAINT "partners_credit_days_check";

ALTER TABLE "partners" DROP COLUMN "creditDays",
ADD COLUMN     "payableCreditDays" INTEGER,
ADD COLUMN     "receivableCreditDays" INTEGER;

-- Not expressible in schema.prisma.

ALTER TABLE "partners" ADD CONSTRAINT "partners_receivable_credit_days_check" CHECK ("receivableCreditDays" >= 0),
ADD CONSTRAINT "partners_payable_credit_days_check" CHECK ("payableCreditDays" >= 0);

-- AlterTable
ALTER TABLE "banks" ADD COLUMN     "shortName" TEXT,
ADD COLUMN     "swiftCode" TEXT;

-- Full names, short names and SWIFT codes from the same VietQR bank list (api.vietqr.io/v2/banks,
-- read 2026-12-10); the name loaded before was the short name. STB keeps its registered name, Sài
-- Gòn Thương Tín, where the list reads "Sài Gòn Tài Lộc".
UPDATE "banks" AS "b"
SET "name" = "v"."name", "shortName" = "v"."shortName", "swiftCode" = "v"."swiftCode"
FROM (VALUES
    ('ICB', 'Ngân hàng TMCP Công thương Việt Nam', 'VietinBank', 'ICBVVNVX'),
    ('VCB', 'Ngân hàng TMCP Ngoại Thương Việt Nam', 'Vietcombank', 'BFTVVNVX'),
    ('BIDV', 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam', 'BIDV', 'BIDVVNVX'),
    ('VBA', 'Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam', 'Agribank', 'VBAAVNVX'),
    ('OCB', 'Ngân hàng TMCP Phương Đông', 'OCB', 'ORCOVNVX'),
    ('MB', 'Ngân hàng TMCP Quân đội', 'MBBank', 'MSCBVNVX'),
    ('TCB', 'Ngân hàng TMCP Kỹ thương Việt Nam', 'Techcombank', 'VTCBVNVX'),
    ('ACB', 'Ngân hàng TMCP Á Châu', 'ACB', 'ASCBVNVX'),
    ('VPB', 'Ngân hàng TMCP Việt Nam Thịnh Vượng', 'VPBank', 'VPBKVNVX'),
    ('TPB', 'Ngân hàng TMCP Tiên Phong', 'TPBank', 'TPBVVNVX'),
    ('STB', 'Ngân hàng TMCP Sài Gòn Thương Tín', 'Sacombank', 'SGTTVNVX'),
    ('HDB', 'Ngân hàng TMCP Phát triển Thành phố Hồ Chí Minh', 'HDBank', 'HDBCVNVX'),
    ('VCCB', 'Ngân hàng TMCP Bản Việt', 'VietCapitalBank', 'VCBCVNVX'),
    ('SCB', 'Ngân hàng TMCP Sài Gòn', 'SCB', 'SACLVNVX'),
    ('VIB', 'Ngân hàng TMCP Quốc tế Việt Nam', 'VIB', 'VNIBVNVX'),
    ('SHB', 'Ngân hàng TMCP Sài Gòn - Hà Nội', 'SHB', 'SHBAVNVX'),
    ('EIB', 'Ngân hàng TMCP Xuất Nhập khẩu Việt Nam', 'Eximbank', 'EBVIVNVX'),
    ('MSB', 'Ngân hàng TMCP Hàng Hải', 'MSB', 'MCOBVNVX'),
    ('CAKE', 'TMCP Việt Nam Thịnh Vượng - Ngân hàng số CAKE by VPBank', 'CAKE', NULL),
    ('Ubank', 'TMCP Việt Nam Thịnh Vượng - Ngân hàng số Ubank by VPBank', 'Ubank', NULL),
    ('TIMO', 'Ngân hàng số Timo by Ban Viet Bank (Timo by Ban Viet Bank)', 'Timo', NULL),
    ('SGICB', 'Ngân hàng TMCP Sài Gòn Công Thương', 'SaigonBank', 'SBITVNVX'),
    ('BAB', 'Ngân hàng TMCP Bắc Á', 'BacABank', 'NASCVNVX'),
    ('PVCB', 'Ngân hàng TMCP Đại Chúng Việt Nam', 'PVcomBank', 'WBVNVNVX'),
    ('PVDB', 'Ngân hàng số PVcomBank', 'PVcomBank Pay', 'WBVNVNVX'),
    ('MBV', 'Ngân hàng TNHH MTV Việt Nam Hiện Đại', 'MBV', 'OCBKUS3M'),
    ('NCB', 'Ngân hàng TMCP Quốc Dân', 'NCB', 'NVBAVNVX'),
    ('SHBVN', 'Ngân hàng TNHH MTV Shinhan Việt Nam', 'ShinhanBank', 'SHBKVNVX'),
    ('ABB', 'Ngân hàng TMCP An Bình', 'ABBANK', 'ABBKVNVX'),
    ('VAB', 'Ngân hàng TMCP Việt Á', 'VietABank', 'VNACVNVX'),
    ('NAB', 'Ngân hàng TMCP Nam Á', 'NamABank', 'NAMAVNVX'),
    ('PGB', 'Ngân hàng TMCP Thịnh vượng và Phát triển', 'PGBank', 'PGBLVNVX'),
    ('VIETBANK', 'Ngân hàng TMCP Việt Nam Thương Tín', 'VietBank', 'VNTTVNVX'),
    ('BVB', 'Ngân hàng TMCP Bảo Việt', 'BaoVietBank', 'BVBVVNVX'),
    ('SEAB', 'Ngân hàng TMCP Đông Nam Á', 'SeABank', 'SEAVVNVX'),
    ('COOPBANK', 'Ngân hàng Hợp tác xã Việt Nam', 'COOPBANK', NULL),
    ('LPB', 'Ngân hàng TMCP Lộc Phát Việt Nam', 'LPBank', 'LVBKVNVX'),
    ('KLB', 'Ngân hàng TMCP Kiên Long', 'KienLongBank', 'KLBKVNVX'),
    ('KBank', 'Ngân hàng Đại chúng TNHH Kasikornbank', 'KBank', 'KASIVNVX'),
    ('KEBHANAHN', 'Ngân hàng KEB Hana – Chi nhánh Hà Nội', 'KEBHANAHN', NULL),
    ('CUBHCM', 'Ngân hàng Cathay United Bank – Chi nhánh Hồ Chí Minh', 'CUBHCM', NULL),
    ('TNEX', 'TNEX by MSB', 'TNEX', NULL),
    ('KEBHANAHCM', 'Ngân hàng KEB Hana – Chi nhánh Thành phố Hồ Chí Minh', 'KEBHanaHCM', NULL),
    ('VBSP', 'Ngân hàng Chính sách Xã hội', 'VBSP', NULL),
    ('ICBC', 'Ngân hàng Công thương Trung Quốc – Chi nhánh thành phố Hà Nội', 'ICBC', NULL),
    ('ESUN', 'Ngân hàng Thương mại TNHH E.SUN – Chi nhánh Đồng Nai (ESUNBANK)', 'ESUN', NULL),
    ('BSP', 'Ngân hàng SinoPac - Chi nhánh Thành phố Hồ Chí Minh', 'BSP', NULL),
    ('BOCHK', 'Ngân hàng Bank of China (Hong Kong) Limited – Chi nhánh Hồ Chí Minh', 'BOCHK', NULL),
    ('BIDC', 'Ngân hàng Đầu Tư Và Phát Triển Campuchia - Chi nhánh Hà Nội', 'BIDC', NULL),
    ('IVB', 'Ngân hàng TNHH Indovina', 'IndovinaBank', NULL),
    ('CBB', 'Ngân hàng Thương mại trách nhiệm hữu hạn một thành viên Ngoại thương Công nghệ số (Vietcombank Neo Limited)', 'CBBank', 'GTBAVNVX'),
    ('CIMB', 'Ngân hàng TNHH MTV CIMB Việt Nam', 'CIMB', 'CIBBVNVN'),
    ('DBS', 'DBS Bank Ltd - Chi nhánh Thành phố Hồ Chí Minh', 'DBSBank', 'DBSSVNVX'),
    ('Vikki', 'Ngân hàng TNHH Một thành viên số Vikki', 'Vikki', 'EACBVNVX'),
    ('GPB', 'Ngân hàng Thương mại TNHH MTV Dầu Khí Toàn Cầu', 'GPBank', 'GBNKVNVX'),
    ('HLBVN', 'Ngân hàng TNHH MTV Hong Leong Việt Nam', 'HongLeong', 'HLBBVNVX'),
    ('HSBC', 'Ngân hàng TNHH MTV HSBC (Việt Nam)', 'HSBC', 'HSBCVNVX'),
    ('CITIBANK', 'Ngân hàng Citibank, N.A. - Chi nhánh Hà Nội', 'Citibank', NULL),
    ('PBVN', 'Ngân hàng TNHH MTV Public Việt Nam', 'PublicBank', 'VIDPVNVX'),
    ('SCVN', 'Ngân hàng TNHH MTV Standard Chartered Bank Việt Nam', 'StandardChartered', 'SCBLVNVX'),
    ('UOB', 'Ngân hàng United Overseas - Chi nhánh TP. Hồ Chí Minh', 'UnitedOverseas', NULL),
    ('VRB', 'Ngân hàng Liên doanh Việt - Nga', 'VRB', NULL),
    ('WVN', 'Ngân hàng TNHH MTV Woori Việt Nam', 'Woori', NULL),
    ('KBHN', 'Ngân hàng Kookmin - Chi nhánh Hà Nội', 'KookminHN', NULL),
    ('KBHCM', 'Ngân hàng Kookmin - Chi nhánh Thành phố Hồ Chí Minh', 'KookminHCM', NULL),
    ('BNP HN', 'Ngân hàng BNP Paribas – Chi nhánh Hà Nội', 'BNP HN', NULL),
    ('BNP HCM', 'Ngân hàng BNP Paribas – Chi nhánh Thành phố Hồ Chí Minh', 'BNP HCM', NULL),
    ('IBK - HN', 'Ngân hàng Công nghiệp Hàn Quốc - Chi nhánh Hà Nội', 'IBKHN', NULL),
    ('IBK - HCM', 'Ngân hàng Công nghiệp Hàn Quốc - Chi nhánh TP. Hồ Chí Minh', 'IBKHCM', NULL),
    ('NHB HN', 'Ngân hàng Nonghyup - Chi nhánh Hà Nội', 'Nonghyup', NULL)
) AS "v" ("code", "name", "shortName", "swiftCode")
WHERE "b"."code" = "v"."code";

-- A bank outside that list keeps its name as its short name.
UPDATE "banks" SET "shortName" = "name" WHERE "shortName" IS NULL;

ALTER TABLE "banks" ALTER COLUMN "shortName" SET NOT NULL;
