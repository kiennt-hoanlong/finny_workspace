import {
  ACCOUNT_TRACKING_FIELDS,
  EAccountDueDateSource,
  EAccountTermSplit,
  EAccountType,
  EBalanceNature,
  EManualControlLevel,
  isLooserControlLevel,
} from '@finny/shared';
import type { TAccountTracking, TAccountTrackingField } from '@finny/shared';
import { hasParentCodePrefix, inheritReportAttributes, inheritTracking } from './account.rules';
import type { TReportAttributes } from './account.rules';

/** One account of the BA's file `nap-san-tai-khoan-tt99.csv`, as the chart stores it. */
export interface ISeedAccount extends TAccountTracking, TReportAttributes {
  code: string;
  name: string;
  nameEn: string | null;
  parentCode: string | null;
  level: number;
  type: EAccountType;
  balanceNature: EBalanceNature;
  isForeignMonetaryItem: boolean;
  postingLocked: boolean;
  manualControlLevel: EManualControlLevel;
}

/** A child whose file left off a dimension of its parent: QT-08 switched it on. */
export interface IInheritedTracking {
  code: string;
  fields: TAccountTrackingField[];
}

const TYPE_WORDS: Readonly<Record<string, EAccountType>> = {
  'Tài sản': EAccountType.Asset,
  'Nợ phải trả': EAccountType.Liability,
  'Vốn chủ sở hữu': EAccountType.Equity,
  'Doanh thu': EAccountType.Revenue,
  'Chi phí': EAccountType.Expense,
  'Thu nhập khác': EAccountType.OtherIncome,
  'Chi phí khác': EAccountType.OtherExpense,
  'Xác định kết quả kinh doanh': EAccountType.Result,
};

export const BALANCE_WORDS: Readonly<Record<string, EBalanceNature>> = {
  'Dư Nợ': EBalanceNature.Debit,
  'Dư Có': EBalanceNature.Credit,
  'Lưỡng tính': EBalanceNature.Both,
};

export const CONTROL_WORDS: Readonly<Record<string, EManualControlLevel>> = {
  'Tự do': EManualControlLevel.Free,
  'Nhạy cảm': EManualControlLevel.Sensitive,
  Chặn: EManualControlLevel.Blocked,
};

export const TERM_SPLIT_WORDS: Readonly<Record<string, EAccountTermSplit>> = {
  'Không tách': EAccountTermSplit.None,
  Tách: EAccountTermSplit.Split,
  'Tách, có Tương đương tiền': EAccountTermSplit.SplitWithCashEquivalent,
};

export const DUE_DATE_WORDS: Readonly<Record<string, EAccountDueDateSource | null>> = {
  '': null,
  'Hạn thanh toán, tự tính theo số ngày Phải thu': EAccountDueDateSource.PaymentTermReceivable,
  'Hạn thanh toán, tự tính theo số ngày Phải trả': EAccountDueDateSource.PaymentTermPayable,
  'Hạn thanh toán, nhập tay': EAccountDueDateSource.PaymentTermManual,
  'Lịch phân bổ': EAccountDueDateSource.AllocationSchedule,
  'Lịch trả nợ khoản vay': EAccountDueDateSource.LoanRepaymentSchedule,
  'Danh sách tiền gửi có kỳ hạn': EAccountDueDateSource.TermDepositList,
};

const YES_NO: Readonly<Record<string, boolean>> = { Có: true, Không: false };

/** Columns 7 to 13 of the file, in the order of `ACCOUNT_TRACKING_FIELDS`. */
const FIRST_TRACKING_COLUMN = 6;

/** The word the file writes for `value`: how a value is named to whoever runs the seed update. */
export const toSeedWord = <T>(words: Readonly<Record<string, T>>, value: T): string =>
  Object.entries(words).find(([, known]) => known === value)?.[0] ?? String(value);

/** RFC 4180: a quoted field may hold commas, line ends and doubled quotes. */
export const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const source = text.replace(/^\uFEFF/, '');
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error(`Row ${rows.length + 1}: a quote is never closed`);
  if (field !== '' || row.length > 0) rows.push([...row, field]);
  return rows.filter((fields) => fields.some((value) => value.trim() !== ''));
};

const wordOf = <T>(
  words: Readonly<Record<string, T>>,
  value: string,
  code: string,
  column: string,
): T => {
  const word = words[value];
  if (word === undefined) {
    throw new Error(`Account ${code}: "${value}" is not a value of ${column}`);
  }
  return word;
};

/** The 16 columns the chart reads; the 17th is for the old MISA accounts (`misa-account-seed.rules`). */
const CHART_COLUMNS = 16;
/** Columns 18 to 20, "Kỳ hạn" to "Nguồn ngày đến hạn": in the BA's file since 23/12/2026. */
const FIRST_ATTRIBUTE_COLUMN = 17;

const cell = (fields: readonly string[], column: number): string => fields[column]?.trim() ?? '';

const toAccount = (fields: string[], header: string[]): Omit<ISeedAccount, 'level'> => {
  const code = cell(fields, 0);
  if (fields.length < CHART_COLUMNS) {
    throw new Error(`Account ${code}: ${fields.length} columns, the file has ${CHART_COLUMNS}`);
  }
  const word = <T>(words: Readonly<Record<string, T>>, column: number): T =>
    wordOf(words, cell(fields, column), code, cell(header, column));
  const tracking = Object.fromEntries(
    ACCOUNT_TRACKING_FIELDS.map((name, offset) => [
      name,
      word(YES_NO, FIRST_TRACKING_COLUMN + offset),
    ]),
  ) as TAccountTracking;
  const attributes: TReportAttributes =
    header.length > FIRST_ATTRIBUTE_COLUMN
      ? {
          termSplit: word(TERM_SPLIT_WORDS, FIRST_ATTRIBUTE_COLUMN),
          balanceBySubAccount: word(YES_NO, FIRST_ATTRIBUTE_COLUMN + 1),
          dueDateSource: word(DUE_DATE_WORDS, FIRST_ATTRIBUTE_COLUMN + 2),
        }
      : inheritReportAttributes(null);
  return {
    code,
    name: cell(fields, 1),
    nameEn: cell(fields, 2) || null,
    parentCode: cell(fields, 3) || null,
    type: word(TYPE_WORDS, 4),
    balanceNature: word(BALANCE_WORDS, 5),
    ...tracking,
    isForeignMonetaryItem: word(YES_NO, 13),
    postingLocked: word(YES_NO, 14),
    manualControlLevel: word(CONTROL_WORDS, 15),
    ...attributes,
  };
};

/**
 * The rows of the file under its header, parents before children. The level comes from the parent
 * chain; a child gets every dimension its parent tracks (QT-08), and `inherited` lists where the
 * file left one off.
 */
export const toSeedAccounts = (
  rows: string[][],
): { accounts: ISeedAccount[]; inherited: IInheritedTracking[] } => {
  const [header = [], ...body] = rows;
  const read = new Map<string, Omit<ISeedAccount, 'level'>>();
  body.forEach((fields) => {
    const account = toAccount(fields, header);
    if (read.has(account.code)) throw new Error(`Account ${account.code} is written twice`);
    read.set(account.code, account);
  });
  const done = new Map<string, ISeedAccount>();
  const placing = new Set<string>();
  const inherited: IInheritedTracking[] = [];

  const place = (code: string): ISeedAccount => {
    const known = done.get(code);
    if (known) return known;
    const account = read.get(code);
    if (!account) throw new Error(`Account ${code} is not in the file`);
    if (account.parentCode === null) {
      const root = { ...account, level: 1 };
      done.set(code, root);
      return root;
    }
    if (!read.has(account.parentCode)) {
      throw new Error(`Account ${code}: its parent ${account.parentCode} is not in the file`);
    }
    if (placing.has(code)) throw new Error(`Account ${code}: its parents make a cycle`);
    placing.add(code);
    const parent = place(account.parentCode);
    if (!hasParentCodePrefix(code, parent.code)) {
      throw new Error(`Account ${code}: the code does not start with its parent ${parent.code}`);
    }
    if (isLooserControlLevel(account.manualControlLevel, parent.manualControlLevel)) {
      throw new Error(
        `Account ${code}: its control level is looser than its parent ${parent.code}`,
      );
    }
    const tracking = inheritTracking(parent, account);
    const added = ACCOUNT_TRACKING_FIELDS.filter((field) => tracking[field] && !account[field]);
    if (added.length > 0) inherited.push({ code, fields: added });
    const child = { ...account, ...tracking, level: parent.level + 1 };
    done.set(code, child);
    return child;
  };

  read.forEach((_, code) => place(code));
  const accounts = [...done.values()].sort(
    (a, b) => a.level - b.level || a.code.localeCompare(b.code),
  );
  return { accounts, inherited };
};

/** A value of a seed as SQL writes it: quoted, or NULL. */
export const toSqlText = (value: string | null): string =>
  value === null ? 'NULL' : `'${value.replaceAll("'", "''")}'`;

const COLUMNS = [
  'id',
  'code',
  'name',
  'nameEn',
  'parentId',
  'level',
  'type',
  'balanceNature',
  ...ACCOUNT_TRACKING_FIELDS,
  'isForeignMonetaryItem',
  'isStandard',
  'postingLocked',
  'manualControlLevel',
  'updatedAt',
];

const valuesOf = (account: ISeedAccount): string =>
  [
    'gen_random_uuid()::text',
    toSqlText(account.code),
    toSqlText(account.name),
    toSqlText(account.nameEn),
    account.parentCode === null
      ? 'NULL'
      : `(SELECT "id" FROM "accounts" WHERE "code" = ${toSqlText(account.parentCode)} AND "companyId" IS NULL)`,
    String(account.level),
    `${toSqlText(account.type)}::"AccountType"`,
    `${toSqlText(account.balanceNature)}::"BalanceNature"`,
    ...ACCOUNT_TRACKING_FIELDS.map((field) => String(account[field])),
    String(account.isForeignMonetaryItem),
    'true',
    String(account.postingLocked),
    `${toSqlText(account.manualControlLevel)}::"ManualControlLevel"`,
    'CURRENT_TIMESTAMP',
  ].join(', ');

/**
 * One INSERT per account, parents first, so a child finds its parent's id. A shared code already
 * in the chart is left as it is: running it again adds nothing (E11).
 */
export const composeSeedSql = (accounts: readonly ISeedAccount[]): string =>
  accounts
    .map(
      (account) =>
        `INSERT INTO "accounts" (${COLUMNS.map((column) => `"${column}"`).join(', ')})\n` +
        `VALUES (${valuesOf(account)})\n` +
        'ON CONFLICT ("code") WHERE "companyId" IS NULL DO NOTHING;',
    )
    .join('\n');
