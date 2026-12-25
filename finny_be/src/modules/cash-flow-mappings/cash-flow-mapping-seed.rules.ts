import { CashFlowDirection } from '@prisma/client';
import { toSqlText } from '../accounts/account-seed.rules';

/** One row of the BA's file `nap-san-anh-xa-luu-chuyen-tien.csv` (Bảng 4.19b). */
export interface ISeedCashFlowMapping {
  direction: CashFlowDirection;
  accountCode: string;
  entryCode: string | null;
  /** The line of B03; `null`: "Không tính". */
  lineCode: string | null;
}

export const DIRECTION_WORDS: Readonly<Record<string, CashFlowDirection>> = {
  'Tiền vào': CashFlowDirection.INFLOW,
  'Tiền ra': CashFlowDirection.OUTFLOW,
};

const EXCLUDED_WORD = 'Không tính';

export const toSeedCashFlowMappings = ([, ...body]: string[][]): ISeedCashFlowMapping[] =>
  body.map(([directionWord = '', accountCode = '', entryCode = '', lineCode = '', name = '']) => {
    const direction = DIRECTION_WORDS[directionWord];
    if (direction === undefined) {
      throw new Error(`Account ${accountCode}: "${directionWord}" is not a direction`);
    }
    // A row without a line says "Không tính": anything else is a line left out by mistake.
    if ((lineCode === '') !== (name === EXCLUDED_WORD)) {
      throw new Error(`${directionWord} ${accountCode}: no line, and not "${EXCLUDED_WORD}"`);
    }
    return { direction, accountCode, entryCode: entryCode || null, lineCode: lineCode || null };
  });

/**
 * The rows of the mapping. A row whose account or sample transaction is not there any more is left
 * out and named in a WARNING, which Postgres writes to its log; the migration goes on. The three
 * columns that name a preloaded row never change, so the unique index keeps a second run from
 * adding one, and a line of B03 a user chose stays.
 */
export const composeCashFlowMappingsSql = (rows: readonly ISeedCashFlowMapping[]): string => {
  const values = rows
    .map(
      (row) =>
        `  (${[row.direction, row.accountCode, row.entryCode, row.lineCode].map(toSqlText).join(', ')})`,
    )
    .join(',\n');
  return `DO $seed$
DECLARE
  "gap" record;
  "skipped" integer := 0;
BEGIN
  CREATE TEMP TABLE "seed_cash_flow_mappings" (
    "direction" text, "account" text, "entry" text, "line" text
  ) ON COMMIT DROP;
  INSERT INTO "seed_cash_flow_mappings" VALUES
${values};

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
    RAISE WARNING 'nap-san-anh-xa-luu-chuyen-tien.csv: % of ${rows.length} rows skipped', "skipped";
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
$seed$;`;
};
