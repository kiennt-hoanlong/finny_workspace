-- FIN-02 QT-90 e: the 84 rows that send a cash line to B03, generated from
-- prisma/seed-data/nap-san-anh-xa-luu-chuyen-tien.csv by prisma/generate-report-seed.ts. A row whose
-- account or sample entry is gone is left out and named in a WARNING (docs/operations.md mục 5).
DO $seed$
DECLARE
  "gap" record;
  "skipped" integer := 0;
BEGIN
  CREATE TEMP TABLE "seed_cash_flow_mappings" (
    "direction" text, "account" text, "entry" text, "line" text
  ) ON COMMIT DROP;
  INSERT INTO "seed_cash_flow_mappings" VALUES
  ('INFLOW', '111', NULL, NULL),
  ('INFLOW', '112', NULL, NULL),
  ('INFLOW', '113', NULL, NULL),
  ('INFLOW', '511', NULL, '01'),
  ('INFLOW', '131', NULL, '01'),
  ('INFLOW', '3331', NULL, '01'),
  ('INFLOW', '3387', NULL, '01'),
  ('INFLOW', '515', NULL, '27'),
  ('INFLOW', '515', 'NV051', '26'),
  ('INFLOW', '128', NULL, '24'),
  ('INFLOW', '221', NULL, '26'),
  ('INFLOW', '222', NULL, '26'),
  ('INFLOW', '228', NULL, '26'),
  ('INFLOW', '211', NULL, '22'),
  ('INFLOW', '213', NULL, '22'),
  ('INFLOW', '217', NULL, '22'),
  ('INFLOW', '411', NULL, '31'),
  ('INFLOW', '3411', NULL, '33'),
  ('INFLOW', '343', NULL, '33'),
  ('INFLOW', '711', NULL, '06'),
  ('INFLOW', '133', NULL, '06'),
  ('INFLOW', '333', NULL, '06'),
  ('INFLOW', '136', NULL, '06'),
  ('INFLOW', '138', NULL, '06'),
  ('INFLOW', '141', NULL, '06'),
  ('INFLOW', '244', NULL, '06'),
  ('INFLOW', '331', NULL, '06'),
  ('INFLOW', '334', NULL, '06'),
  ('INFLOW', '336', NULL, '06'),
  ('INFLOW', '338', NULL, '06'),
  ('INFLOW', '344', NULL, '06'),
  ('INFLOW', '413', NULL, '61'),
  ('OUTFLOW', '111', NULL, NULL),
  ('OUTFLOW', '112', NULL, NULL),
  ('OUTFLOW', '113', NULL, NULL),
  ('OUTFLOW', '331', NULL, '02'),
  ('OUTFLOW', '133', NULL, '02'),
  ('OUTFLOW', '1332', NULL, '21'),
  ('OUTFLOW', '152', NULL, '02'),
  ('OUTFLOW', '153', NULL, '02'),
  ('OUTFLOW', '154', NULL, '02'),
  ('OUTFLOW', '156', NULL, '02'),
  ('OUTFLOW', '242', NULL, '02'),
  ('OUTFLOW', '335', NULL, '02'),
  ('OUTFLOW', '621', NULL, '02'),
  ('OUTFLOW', '627', NULL, '02'),
  ('OUTFLOW', '6271', NULL, '03'),
  ('OUTFLOW', '622', NULL, '03'),
  ('OUTFLOW', '632', NULL, '02'),
  ('OUTFLOW', '641', NULL, '02'),
  ('OUTFLOW', '6411', NULL, '03'),
  ('OUTFLOW', '642', NULL, '02'),
  ('OUTFLOW', '6421', NULL, '03'),
  ('OUTFLOW', '6425', NULL, '07'),
  ('OUTFLOW', '334', NULL, '03'),
  ('OUTFLOW', '635', NULL, '04'),
  ('OUTFLOW', '3334', NULL, '05'),
  ('OUTFLOW', '333', NULL, '07'),
  ('OUTFLOW', '131', NULL, '07'),
  ('OUTFLOW', '136', NULL, '07'),
  ('OUTFLOW', '138', NULL, '07'),
  ('OUTFLOW', '141', NULL, '07'),
  ('OUTFLOW', '244', NULL, '07'),
  ('OUTFLOW', '336', NULL, '07'),
  ('OUTFLOW', '338', NULL, '07'),
  ('OUTFLOW', '344', NULL, '07'),
  ('OUTFLOW', '353', NULL, '07'),
  ('OUTFLOW', '811', NULL, '07'),
  ('OUTFLOW', '211', NULL, '21'),
  ('OUTFLOW', '213', NULL, '21'),
  ('OUTFLOW', '217', NULL, '21'),
  ('OUTFLOW', '241', NULL, '21'),
  ('OUTFLOW', '128', NULL, '23'),
  ('OUTFLOW', '221', NULL, '25'),
  ('OUTFLOW', '222', NULL, '25'),
  ('OUTFLOW', '228', NULL, '25'),
  ('OUTFLOW', '411', NULL, '32'),
  ('OUTFLOW', '419', NULL, '32'),
  ('OUTFLOW', '3411', NULL, '34'),
  ('OUTFLOW', '343', NULL, '34'),
  ('OUTFLOW', '3412', NULL, '35'),
  ('OUTFLOW', '332', NULL, '36'),
  ('OUTFLOW', '421', NULL, '36'),
  ('OUTFLOW', '413', NULL, '61');

  FOR "gap" IN
    SELECT s.*, a."id" AS "accountId"
    FROM "seed_cash_flow_mappings" s
    LEFT JOIN "accounts" a ON a."code" = s."account" AND a."companyId" IS NULL
    LEFT JOIN "sample_entries" e ON e."code" = s."entry"
    WHERE a."id" IS NULL OR (s."entry" IS NOT NULL AND e."id" IS NULL)
  LOOP
    "skipped" := "skipped" + 1;
    RAISE WARNING 'nap-san-anh-xa-luu-chuyen-tien.csv: skipped %, account %, sample entry %: no %',
      "gap"."direction", "gap"."account", coalesce("gap"."entry", '-'),
      CASE WHEN "gap"."accountId" IS NULL THEN 'shared account ' || "gap"."account" ELSE 'sample entry ' || "gap"."entry" END;
  END LOOP;
  IF "skipped" > 0 THEN
    RAISE WARNING 'nap-san-anh-xa-luu-chuyen-tien.csv: % of 84 rows skipped', "skipped";
  END IF;

  INSERT INTO "cash_flow_mappings" ("id", "direction", "contraAccountId", "sampleEntryId", "reportLineId", "isExcluded", "isSeeded", "updatedAt")
  SELECT gen_random_uuid()::text, s."direction"::"CashFlowDirection", a."id", e."id", l."id", s."line" IS NULL, true, CURRENT_TIMESTAMP
  FROM "seed_cash_flow_mappings" s
  JOIN "accounts" a ON a."code" = s."account" AND a."companyId" IS NULL
  LEFT JOIN "sample_entries" e ON e."code" = s."entry"
  LEFT JOIN "report_lines" l ON l."template" = 'B03' AND l."code" = s."line"
  WHERE s."entry" IS NULL OR e."id" IS NOT NULL
  ON CONFLICT DO NOTHING;
END
$seed$;
