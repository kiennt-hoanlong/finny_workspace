import { EReportLineMethod, EReportSign, EReportTemplate, EReportTerm } from '@finny/shared';
import { toSqlText } from '../accounts/account-seed.rules';

/** One line of the BA's file `nap-san-mau-bao-cao.csv`. */
export interface ISeedReportLine {
  template: EReportTemplate;
  sortOrder: number;
  code: string;
  name: string;
  isTotal: boolean;
  formula: string | null;
  isNegative: boolean;
  parentCode: string | null;
}

/** One row of the BA's file `nap-san-dong-gan-chi-tieu.csv`. */
export interface ISeedReportLineAccount {
  template: EReportTemplate;
  code: string;
  /** `null` on the rows of B03, where the file writes every cash account ("111; 112; 113"). */
  accountCode: string | null;
  method: EReportLineMethod;
  contraAccountCode: string | null;
  sign: EReportSign;
  term: EReportTerm;
}

const TEMPLATES: Readonly<Record<string, EReportTemplate>> = {
  B01: EReportTemplate.B01,
  B02: EReportTemplate.B02,
  B03: EReportTemplate.B03,
};

const YES_NO: Readonly<Record<string, boolean>> = { Có: true, Không: false };

/** "Cách lấy số" as Bảng 4.5 dòng 3 names each. */
export const METHOD_WORDS: Readonly<Record<string, EReportLineMethod>> = {
  'Dư Nợ': EReportLineMethod.DebitBalance,
  'Dư Có': EReportLineMethod.CreditBalance,
  'Số dư thuần': EReportLineMethod.NetBalance,
  'Phát sinh Nợ': EReportLineMethod.DebitTurnover,
  'Phát sinh Có': EReportLineMethod.CreditTurnover,
  'Tổng dư Nợ chi tiết theo đối tác': EReportLineMethod.DebitBalanceByPartner,
  'Tổng dư Có chi tiết theo đối tác': EReportLineMethod.CreditBalanceByPartner,
  'Tổng dư Nợ chi tiết từng đối tượng': EReportLineMethod.DebitBalanceByObject,
  'Tổng dư Có chi tiết từng đối tượng': EReportLineMethod.CreditBalanceByObject,
  'Tổng dư Nợ từng tài khoản chi tiết': EReportLineMethod.DebitBalanceBySubAccount,
  'Tổng dư Có từng tài khoản chi tiết': EReportLineMethod.CreditBalanceBySubAccount,
  'Theo chỉ tiêu lưu chuyển tiền trên dòng tiền': EReportLineMethod.CashFlowLine,
  'Dư Nợ đầu kỳ': EReportLineMethod.OpeningDebitBalance,
  'Dư Có đầu kỳ': EReportLineMethod.OpeningCreditBalance,
  'Tổng dư Nợ đầu kỳ chi tiết theo đối tác': EReportLineMethod.OpeningDebitBalanceByPartner,
  'Tổng dư Có đầu kỳ chi tiết theo đối tác': EReportLineMethod.OpeningCreditBalanceByPartner,
  'Phát sinh Nợ không kể kết chuyển': EReportLineMethod.DebitTurnoverExclClosing,
  'Phát sinh Có không kể kết chuyển': EReportLineMethod.CreditTurnoverExclClosing,
};

const SIGN_WORDS: Readonly<Record<string, EReportSign>> = {
  Cộng: EReportSign.Plus,
  Trừ: EReportSign.Minus,
};

export const TERM_WORDS: Readonly<Record<string, EReportTerm>> = {
  'Ngắn hạn': EReportTerm.Short,
  'Dài hạn': EReportTerm.Long,
  'Tương đương tiền': EReportTerm.CashEquivalent,
  'Không tách': EReportTerm.None,
};

/** The columns of one row, read by place; a word the file should not hold stops the script. */
const reader = (fields: readonly string[], header: readonly string[], codeColumn: number) => {
  const cell = (column: number): string => fields[column]?.trim() ?? '';
  const row = `${cell(0)} ${cell(codeColumn)}`;
  const word = <T>(words: Readonly<Record<string, T>>, column: number): T => {
    const value = words[cell(column)];
    if (value === undefined) {
      throw new Error(`${row}: "${cell(column)}" is not a value of ${header[column] ?? column}`);
    }
    return value;
  };
  return { cell, row, word };
};

/** The lines under the header of the file, in its order. */
export const toSeedReportLines = ([header = [], ...body]: string[][]): ISeedReportLine[] => {
  const lines = body.map((fields): ISeedReportLine => {
    const { cell, row, word } = reader(fields, header, 2);
    const sortOrder = Number(cell(1));
    if (!Number.isInteger(sortOrder)) throw new Error(`${row}: "${cell(1)}" is not an order`);
    return {
      template: word(TEMPLATES, 0),
      sortOrder,
      code: cell(2),
      name: cell(3),
      isTotal: word(YES_NO, 4),
      formula: cell(5) || null,
      isNegative: word(YES_NO, 6),
      parentCode: cell(7) || null,
    };
  });
  const known = new Set(lines.map(({ template, code }) => `${template} ${code}`));
  lines.forEach(({ template, code, parentCode }) => {
    if (parentCode !== null && !known.has(`${template} ${parentCode}`)) {
      throw new Error(`${template} ${code}: its parent ${parentCode} is not in the file`);
    }
  });
  return lines;
};

/** The rows under the header of the file, in its order. */
export const toSeedReportLineAccounts = ([
  header = [],
  ...body
]: string[][]): ISeedReportLineAccount[] =>
  body.map((fields) => {
    const { cell, word } = reader(fields, header, 1);
    const method = word(METHOD_WORDS, 3);
    return {
      template: word(TEMPLATES, 0),
      code: cell(1),
      accountCode: method === EReportLineMethod.CashFlowLine ? null : cell(2),
      method,
      contraAccountCode: cell(4) || null,
      sign: word(SIGN_WORDS, 5),
      term: word(TERM_WORDS, 6),
    };
  });

/** The rows of a VALUES list, one a line; `true`, `false` and numbers are given as they are. */
const toValues = (rows: readonly (readonly (string | number | boolean | null)[])[]): string =>
  rows
    .map((row) => {
      const cells = row.map((value) =>
        typeof value === 'string' || value === null ? toSqlText(value) : String(value),
      );
      return `  (${cells.join(', ')})`;
    })
    .join(',\n');

/**
 * The lines, then the line above each. The catalogue is read only (QT-24), so a line already there
 * takes the values of the file: running it again changes nothing.
 */
export const composeReportLinesSql = (lines: readonly ISeedReportLine[]): string => {
  const values = lines.map((line) => [
    line.template,
    line.code,
    line.name,
    line.sortOrder,
    line.isTotal,
    line.formula,
    line.isNegative,
  ]);
  const parents = lines.flatMap(({ template, code, parentCode }) =>
    parentCode === null ? [] : [[template, code, parentCode]],
  );
  return `INSERT INTO "report_lines" ("id", "template", "code", "name", "sortOrder", "isTotal", "formula", "isNegative", "updatedAt")
SELECT gen_random_uuid()::text, s."template"::"ReportTemplate", s."code", s."name", s."sortOrder", s."isTotal", s."formula", s."isNegative", CURRENT_TIMESTAMP
FROM (VALUES
${toValues(values)}
) AS s ("template", "code", "name", "sortOrder", "isTotal", "formula", "isNegative")
ON CONFLICT ("template", "code") DO UPDATE
SET "name" = EXCLUDED."name", "sortOrder" = EXCLUDED."sortOrder", "isTotal" = EXCLUDED."isTotal",
    "formula" = EXCLUDED."formula", "isNegative" = EXCLUDED."isNegative", "updatedAt" = EXCLUDED."updatedAt";

UPDATE "report_lines" AS child
SET "parentId" = parent."id"
FROM (VALUES
${toValues(parents)}
) AS s ("template", "code", "parentCode")
JOIN "report_lines" AS parent ON parent."template" = s."template"::"ReportTemplate" AND parent."code" = s."parentCode"
WHERE child."template" = s."template"::"ReportTemplate" AND child."code" = s."code";`;
};

/**
 * The rows under the lines. A row whose account is not in the shared chart any more is left out and
 * named in a WARNING, which Postgres writes to its log; the migration goes on. A line that has a
 * preloaded row already is left as it is, so running it again neither adds a row nor undoes an edit.
 */
export const composeReportLineAccountsSql = (
  accounts: readonly ISeedReportLineAccount[],
): string => {
  const values = accounts.map((row) => [
    row.template,
    row.code,
    row.accountCode,
    row.method,
    row.contraAccountCode,
    row.sign,
    row.term,
  ]);
  return `DO $seed$
DECLARE
  "gap" record;
  "skipped" integer := 0;
BEGIN
  CREATE TEMP TABLE "seed_report_line_accounts" (
    "template" text, "line" text, "account" text, "method" text, "contra" text, "sign" text, "term" text
  ) ON COMMIT DROP;
  INSERT INTO "seed_report_line_accounts" VALUES
${toValues(values)};

  FOR "gap" IN
    SELECT s.*, concat_ws(', ', CASE WHEN a."id" IS NULL THEN s."account" END, CASE WHEN c."id" IS NULL THEN s."contra" END) AS "missing"
    FROM "seed_report_line_accounts" s
    LEFT JOIN "accounts" a ON a."code" = s."account" AND a."companyId" IS NULL
    LEFT JOIN "accounts" c ON c."code" = s."contra" AND c."companyId" IS NULL
    WHERE (s."account" IS NOT NULL AND a."id" IS NULL) OR (s."contra" IS NOT NULL AND c."id" IS NULL)
  LOOP
    "skipped" := "skipped" + 1;
    RAISE WARNING 'nap-san-dong-gan-chi-tieu.csv: skipped % line %, account %, %: no shared account %',
      "gap"."template", "gap"."line", "gap"."account", "gap"."method", "gap"."missing";
  END LOOP;
  IF "skipped" > 0 THEN
    RAISE WARNING 'nap-san-dong-gan-chi-tieu.csv: % of ${accounts.length} rows skipped', "skipped";
  END IF;

  INSERT INTO "report_line_accounts" ("id", "reportLineId", "accountId", "method", "contraAccountId", "sign", "term", "isSeeded", "updatedAt")
  SELECT gen_random_uuid()::text, l."id", a."id", s."method"::"ReportLineMethod", c."id", s."sign"::"ReportSign", s."term"::"ReportTerm", true, CURRENT_TIMESTAMP
  FROM "seed_report_line_accounts" s
  JOIN "report_lines" l ON l."template" = s."template"::"ReportTemplate" AND l."code" = s."line"
  LEFT JOIN "accounts" a ON a."code" = s."account" AND a."companyId" IS NULL
  LEFT JOIN "accounts" c ON c."code" = s."contra" AND c."companyId" IS NULL
  WHERE (s."account" IS NULL OR a."id" IS NOT NULL)
    AND (s."contra" IS NULL OR c."id" IS NOT NULL)
    AND NOT EXISTS (SELECT 1 FROM "report_line_accounts" x WHERE x."reportLineId" = l."id" AND x."isSeeded")
  ON CONFLICT DO NOTHING;
END
$seed$;`;
};
