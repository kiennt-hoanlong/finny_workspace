import { ALWAYS_POSTABLE_ACCOUNT_CODE } from '@finny/shared';

/** One old MISA account as the lookup stores it; `finnyCode` is `null` when none is chosen. */
export interface ISeedMisaAccount {
  code: string;
  name: string;
  finnyCode: string | null;
}

/** The chart file: the code, the parent and "Tài khoản MISA cũ (Thông tư 133)". */
const CODE_COLUMN = 0;
const PARENT_COLUMN = 3;
const MISA_COLUMN = 16;

/** What QT-30 c says beside the files: it changed once since the lookup was loaded. */
export interface IMisaLookupRules {
  /**
   * These answer to no old MISA account, nor do their children. An empty cell there does not take
   * the value of the parent.
   */
  unmatchedCodes: readonly string[];
  /** The Finny account of an old one, whatever the files say. */
  exceptions: Readonly<Record<string, string>>;
}

/** As the merged migration `fin02_seed_misa_accounts` was generated: never changed. */
export const MISA_RULES_SEEDED: IMisaLookupRules = {
  unmatchedCodes: ['2295', '8212', '243', '347', '158', '171', '215', '337', '357', '412'],
  exceptions: {},
};

/** After the review of 23/12/2026. 1368 and 3368 are locked: 1388 and 3388 take their entries. */
export const MISA_RULES_2026_12_23: IMisaLookupRules = {
  unmatchedCodes: [...MISA_RULES_SEEDED.unmatchedCodes, '3348', '3523', '521', '82112'],
  exceptions: { '1368': '1388', '3368': '3388' },
};

/**
 * Issue #66: 6422 of Circular 133 is the whole group of administrative expenses, 6422 of Circular
 * 99 only its materials. The same code does not mean the same account.
 */
const SAME_CODE_OTHER_MEANING = '6422';

const cell = (row: readonly string[], column: number): string => row[column]?.trim() ?? '';

interface IChartRow {
  code: string;
  parentCode: string;
  misaCodes: string[];
}

const readChartRow = (row: string[]): IChartRow => {
  const code = cell(row, CODE_COLUMN);
  if (row.length <= MISA_COLUMN) {
    throw new Error(`Account ${code}: the file has no column for the old MISA account`);
  }
  return {
    code,
    parentCode: cell(row, PARENT_COLUMN),
    misaCodes: cell(row, MISA_COLUMN)
      .split(';')
      .map((misaCode) => misaCode.trim())
      .filter((misaCode) => misaCode !== ''),
  };
};

/** The old MISA accounts a row answers to: its own cell, else the nearest parent's (QT-30 c). */
const findMisaCodes = (
  row: IChartRow,
  chart: ReadonlyMap<string, IChartRow>,
  rules: IMisaLookupRules,
): string[] => {
  if (row.misaCodes.length > 0) return row.misaCodes;
  if (rules.unmatchedCodes.includes(row.code)) return [];
  const parent = chart.get(row.parentCode);
  return parent ? findMisaCodes(parent, chart, rules) : [];
};

/** The Finny accounts a line may be posted to (QT-07, QT-64), by the old MISA account. */
const groupByMisaCode = (
  rows: readonly IChartRow[],
  chart: ReadonlyMap<string, IChartRow>,
  rules: IMisaLookupRules,
): Map<string, string[]> => {
  const parents = new Set(rows.map(({ parentCode }) => parentCode));
  const groups = new Map<string, string[]>();
  rows
    .filter(({ code }) => code === ALWAYS_POSTABLE_ACCOUNT_CODE || !parents.has(code))
    .forEach((row) =>
      findMisaCodes(row, chart, rules).forEach((misaCode) => {
        groups.set(misaCode, [...(groups.get(misaCode) ?? []), row.code]);
      }),
    );
  return groups;
};

/** QT-30 c: the account with the same code, else the only one there is, else none. */
const pickFinnyCode = (misaCode: string, candidates: readonly string[]): string | null => {
  if (misaCode !== SAME_CODE_OTHER_MEANING && candidates.includes(misaCode)) return misaCode;
  const [only] = candidates;
  return candidates.length === 1 && only !== undefined ? only : null;
};

/**
 * The lookup Finny ships with (QT-27 a, QT-30 b, c), in the order of the MISA file. Both files
 * come with their header row.
 */
export const toSeedMisaAccounts = (
  misaRows: string[][],
  chartRows: string[][],
  rules: IMisaLookupRules = MISA_RULES_SEEDED,
): ISeedMisaAccount[] => {
  const rows = chartRows.slice(1).map(readChartRow);
  const chart = new Map(rows.map((row) => [row.code, row]));
  Object.values(rules.exceptions).forEach((finnyCode) => {
    if (!chart.has(finnyCode)) throw new Error(`Account ${finnyCode} is not in the chart file`);
  });
  const groups = groupByMisaCode(rows, chart, rules);
  const seen = new Set<string>();
  return misaRows.slice(1).map((row) => {
    const code = cell(row, 0);
    if (seen.has(code)) throw new Error(`MISA account ${code} is written twice`);
    seen.add(code);
    const finnyCode = rules.exceptions[code] ?? pickFinnyCode(code, groups.get(code) ?? []);
    return { code, name: cell(row, 1), finnyCode };
  });
};

const text = (value: string): string => `'${value.replaceAll("'", "''")}'`;

const toValues = ({ code, name, finnyCode }: ISeedMisaAccount): string => {
  const account =
    finnyCode === null
      ? 'NULL'
      : `(SELECT "id" FROM "accounts" WHERE "code" = ${text(finnyCode)} AND "companyId" IS NULL)`;
  return `(gen_random_uuid()::text, ${text(code)}, ${text(name)}, ${account}, CURRENT_TIMESTAMP)`;
};

/** One INSERT of every row, each pointing to the shared account of its code. */
export const composeMisaSeedSql = (accounts: readonly ISeedMisaAccount[]): string =>
  'INSERT INTO "misa_accounts" ("id", "code", "name", "finnyAccountId", "updatedAt")\nVALUES\n' +
  `${accounts.map((account) => `  ${toValues(account)}`).join(',\n')};`;
