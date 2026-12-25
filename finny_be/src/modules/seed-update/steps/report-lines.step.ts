import { randomUUID } from 'node:crypto';
import { EAuditAction, ECatalogStatus, EReportTemplate } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { toSeedWord } from '../../accounts/account-seed.rules';
import {
  ISeedReportLineAccount,
  METHOD_WORDS,
  TERM_WORDS,
  toSeedReportLineAccounts,
  toSeedReportLines,
} from '../../report-lines/report-line-seed.rules';
import {
  composeReportLineAccountEntry,
  composeReportLineEntry,
} from '../../report-lines/report-line.errors';
import {
  composeReportLineAccountValues,
  REPORT_LINE_ACCOUNT_SELECT,
  TReportLineAccountRow,
} from '../../report-lines/report-line.view';
import { readNewSeedRows, readOldSeedRows } from '../seed-files';
import { describeChange, describeResult, mergePlans, planSeedRow } from '../seed-row-plan';
import type { TSeedCellFormats } from '../seed-row-plan';
import { EMPTY_PLAN, ISeedUpdatePlan, ISeedUpdateStep } from '../seed-update-step';
import {
  findReportLineChanges,
  IReportFiles,
  IReportLineChange,
  IReportLineChanges,
  TReportLineCells,
} from './report-line-changes';

interface IReportAccount {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
}

/** The catalogues as they are: every line, the shared accounts, the rows of B01 and B02. */
export interface IReportCatalogs {
  lines: (TReportLineCells & { id: string; template: EReportTemplate; code: string })[];
  accounts: IReportAccount[];
  rows: TReportLineAccountRow[];
}

const toYesNo = (value: boolean): string => (value ? 'Có' : 'Không');

const LINE_FORMATS: TSeedCellFormats<TReportLineCells> = {
  isTotal: { label: 'Dòng tổng', toText: toYesNo },
  formula: { label: 'Công thức', toText: (value) => value ?? 'trống' },
};

const planLine = (
  { lines }: IReportCatalogs,
  { template, code, before, after }: IReportLineChange,
): ISeedUpdatePlan => {
  const text = `Chỉ tiêu ${code} của ${template}`;
  const line = lines.find((row) => row.template === template && row.code === code);
  if (!line) return { ...EMPTY_PLAN, missing: [text] };
  const { id, isTotal, formula } = line;
  const current = { isTotal, formula };
  return planSeedRow({
    text,
    formats: LINE_FORMATS,
    current,
    before,
    after,
    write: async (tx) => {
      await tx.reportLine.update({ where: { id }, data: after });
    },
    entry: composeReportLineEntry(id, { template, code, ...current }, { template, code, ...after }),
  });
};

type TRowCells = Pick<ISeedReportLineAccount, 'code' | 'method' | 'term'>;

const ROW_FORMATS: TSeedCellFormats<TRowCells> = {
  code: { label: 'Chỉ tiêu', toText: (value) => value },
  method: { label: 'Cách lấy số', toText: (value) => toSeedWord(METHOD_WORDS, value) },
  term: { label: 'Kỳ hạn', toText: (value) => toSeedWord(TERM_WORDS, value) },
};

const cellsOf = ({ code, method, term }: ISeedReportLineAccount): TRowCells => ({
  code,
  method,
  term,
});

/** "chỉ tiêu 123, Dư Nợ, Không tách". */
const describeRow = ({ reportLine, method, term }: TReportLineAccountRow): string =>
  `chỉ tiêu ${reportLine.code}, ${toSeedWord(METHOD_WORDS, method)}, ${toSeedWord(TERM_WORDS, term)}`;

/** Everything a row of the file points to, or the name of what is not there. */
interface IRowTarget {
  line: IReportCatalogs['lines'][number];
  account: IReportAccount;
  contraAccount: IReportAccount | null;
}

const findTarget = (
  { lines, accounts }: IReportCatalogs,
  row: ISeedReportLineAccount,
): IRowTarget | { missing: string } => {
  const line = lines.find(({ template, code }) => template === row.template && code === row.code);
  if (!line) return { missing: `Chỉ tiêu ${row.code} của ${row.template}` };
  const accountOf = (code: string | null) => accounts.find((account) => account.code === code);
  const account = accountOf(row.accountCode);
  if (!account) return { missing: `Tài khoản ${row.accountCode ?? ''}` };
  const contraAccount = accountOf(row.contraAccountCode);
  if (row.contraAccountCode !== null && !contraAccount) {
    return { missing: `Tài khoản ${row.contraAccountCode}` };
  }
  return { line, account, contraAccount: contraAccount ?? null };
};

/** What the unique index holds one of (QT-25). The sign is not in it: a row keeps the one it has. */
const findRow = (
  rows: readonly TReportLineAccountRow[],
  { line, account, contraAccount }: IRowTarget,
  { method, term }: ISeedReportLineAccount,
): TReportLineAccountRow | undefined =>
  rows.find(
    (row) =>
      row.reportLineId === line.id &&
      row.accountId === account.id &&
      row.contraAccountId === (contraAccount?.id ?? null) &&
      row.method === method &&
      row.term === term,
  );

const planChangedRow = (
  catalogs: IReportCatalogs,
  { before, after }: IReportLineChanges['changed'][number],
): ISeedUpdatePlan => {
  const text = `Dòng gắn ${before.accountCode ?? ''} ở chỉ tiêu ${before.code} của ${before.template}`;
  const from = findTarget(catalogs, before);
  const to = findTarget(catalogs, after);
  if ('missing' in from) return { ...EMPTY_PLAN, missing: [`${from.missing}, của ${text}`] };
  if ('missing' in to) return { ...EMPTY_PLAN, missing: [`${to.missing}, của ${text}`] };

  const seeded = catalogs.rows.filter(({ isSeeded }) => isSeeded);
  const row = findRow(seeded, from, before);
  if (!row) {
    if (findRow(seeded, to, after)) {
      const result = describeResult(ROW_FORMATS, cellsOf(before), cellsOf(after));
      return { ...EMPTY_PLAN, upToDate: [`${text}, ${result}`] };
    }
    const lineIds = new Set([from.line.id, to.line.id]);
    const left = seeded.filter(
      ({ accountId, reportLineId }) => accountId === from.account.id && lineIds.has(reportLineId),
    );
    return left.length === 0
      ? { ...EMPTY_PLAN, missing: [text] }
      : {
          ...EMPTY_PLAN,
          kept: [`${text} đã được sửa, đang có: ${left.map(describeRow).join('; ')}`],
        };
  }
  const taken = findRow(catalogs.rows, to, after);
  if (taken) {
    return {
      ...EMPTY_PLAN,
      kept: [
        `${text}: nơi đến đã có dòng ${taken.isSeeded ? 'nạp sẵn' : 'người dùng tự thêm'} (${describeRow(taken)}). Giữ cả dòng nạp sẵn (${describeRow(row)})`,
      ],
    };
  }
  const { id } = row;
  const data = { reportLineId: to.line.id, method: after.method, term: after.term };
  const saved = { ...row, ...data, reportLine: to.line };
  return {
    ...EMPTY_PLAN,
    changes: [
      {
        text: `${text}, ${describeChange(ROW_FORMATS, cellsOf(before), cellsOf(after))}`,
        write: async (tx) => {
          await tx.reportLineAccount.update({ where: { id }, data });
        },
        entry: composeReportLineAccountEntry(
          EAuditAction.Update,
          id,
          composeReportLineAccountValues(row),
          composeReportLineAccountValues(saved),
        ),
      },
    ],
  };
};

/** The row as the log and the database have it. */
const composeAddedRow = (
  { line, account, contraAccount }: IRowTarget,
  { method, sign, term }: ISeedReportLineAccount,
) => ({
  id: randomUUID(),
  reportLineId: line.id,
  accountId: account.id,
  contraAccountId: contraAccount?.id ?? null,
  method,
  sign,
  term,
  isSeeded: true,
});

const planAddedRow = (catalogs: IReportCatalogs, row: ISeedReportLineAccount): ISeedUpdatePlan => {
  const text = `dòng gắn ${row.accountCode ?? ''} vào chỉ tiêu ${row.code} của ${row.template}`;
  const target = findTarget(catalogs, row);
  if ('missing' in target) {
    return { ...EMPTY_PLAN, missing: [`${target.missing}, của ${text}`] };
  }
  const { line, account, contraAccount } = target;
  const taken = findRow(catalogs.rows, target, row);
  if (taken?.isSeeded) return { ...EMPTY_PLAN, upToDate: [`${text}, ${describeRow(taken)}`] };
  if (taken) {
    return {
      ...EMPTY_PLAN,
      kept: [`người dùng đã tự thêm ${text} (${describeRow(taken)})`],
    };
  }
  const stopped = [account, contraAccount].find((used) => used?.isActive === false);
  if (stopped) {
    return {
      ...EMPTY_PLAN,
      notes: [`Không thêm ${text}: tài khoản ${stopped.code} đang Ngừng dùng`],
    };
  }
  const data = composeAddedRow(target, row);
  const words = [
    toSeedWord(METHOD_WORDS, row.method),
    ...(contraAccount ? [`đối ứng ${contraAccount.code}`] : []),
    toSeedWord(TERM_WORDS, row.term),
  ];
  return {
    ...EMPTY_PLAN,
    changes: [
      {
        text: `thêm ${text}: ${words.join(', ')}`,
        write: async (tx) => {
          await tx.reportLineAccount.create({ data });
        },
        entry: composeReportLineAccountEntry(
          EAuditAction.Create,
          data.id,
          null,
          composeReportLineAccountValues({
            ...data,
            updatedAt: new Date(),
            account,
            contraAccount,
            reportLine: line,
          }),
        ),
      },
    ],
  };
};

/** In this order: the line first, so that a row goes under 411 once it is no total (QT-24 a). */
export const planReportLines = (
  catalogs: IReportCatalogs,
  { lines, changed, added }: IReportLineChanges,
): ISeedUpdatePlan =>
  mergePlans([
    ...lines.map((change) => planLine(catalogs, change)),
    ...changed.map((change) => planChangedRow(catalogs, change)),
    ...added.map((row) => planAddedRow(catalogs, row)),
  ]);

const readCatalogs = async (tx: Prisma.TransactionClient): Promise<IReportCatalogs> => {
  const accounts = await tx.account.findMany({
    where: { companyId: null },
    select: { id: true, code: true, name: true, status: true },
  });
  return {
    lines: await tx.reportLine.findMany({
      select: { id: true, template: true, code: true, isTotal: true, formula: true },
    }),
    accounts: accounts.map(({ status, ...account }) => ({
      ...account,
      isActive: status === ECatalogStatus.Active,
    })),
    rows: await tx.reportLineAccount.findMany({
      where: { reportLine: { template: { in: [EReportTemplate.B01, EReportTemplate.B02] } } },
      select: REPORT_LINE_ACCOUNT_SELECT,
    }),
  };
};

const readFiles = (read: (name: string) => string[][]): IReportFiles => ({
  lines: toSeedReportLines(read('nap-san-mau-bao-cao.csv')),
  rows: toSeedReportLineAccounts(read('nap-san-dong-gan-chi-tieu.csv')),
});

/** FIN-02 QT-24 c: where the reports take their figures from, as the BA settled it on 23/12/2026. */
export const reportLinesStep: ISeedUpdateStep = {
  name: 'report-lines-23-12',
  title: 'Chỉ tiêu 411 của B01 và các dòng gắn tài khoản nạp sẵn của B01, B02',
  plan: async (tx) =>
    planReportLines(
      await readCatalogs(tx),
      findReportLineChanges(readFiles(readOldSeedRows), readFiles(readNewSeedRows)),
    ),
};
