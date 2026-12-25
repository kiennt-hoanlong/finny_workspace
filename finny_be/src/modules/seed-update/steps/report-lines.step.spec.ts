import { EAuditAction, EReportLineMethod, EReportSign, EReportTerm } from '@finny/shared';
import {
  toSeedReportLineAccounts,
  toSeedReportLines,
} from '../../report-lines/report-line-seed.rules';
import { TReportLineAccountRow } from '../../report-lines/report-line.view';
import { readNewSeedRows, readOldSeedRows } from '../seed-files';
import { findReportLineChanges } from './report-line-changes';
import { IReportCatalogs, planReportLines } from './report-lines.step';

const LINES = 'nap-san-mau-bao-cao.csv';
const ROWS = 'nap-san-dong-gan-chi-tieu.csv';
const oldLines = toSeedReportLines(readOldSeedRows(LINES));
const oldRows = toSeedReportLineAccounts(readOldSeedRows(ROWS));
const changes = findReportLineChanges(
  { lines: oldLines, rows: oldRows },
  {
    lines: toSeedReportLines(readNewSeedRows(LINES)),
    rows: toSeedReportLineAccounts(readNewSeedRows(ROWS)),
  },
);

const refOf = (code: string) => ({ id: code, code, name: code });
const rowOf = (
  line: string,
  account: string,
  over: Partial<TReportLineAccountRow> = {},
): TReportLineAccountRow => {
  const [template = 'B01', code = ''] = line.split(' ');
  return {
    id: `${line} ${account} ${over.contraAccountId ?? ''}`,
    reportLineId: line,
    accountId: account,
    account: refOf(account),
    method: EReportLineMethod.DebitBalance,
    contraAccountId: null,
    contraAccount: null,
    sign: EReportSign.Plus,
    term: EReportTerm.None,
    isSeeded: true,
    updatedAt: new Date(0),
    reportLine: { template: template === 'B02' ? 'B02' : 'B01', code, isTotal: false },
    ...over,
  };
};
/** The catalogues as the migrations left them. */
const catalogs: IReportCatalogs = {
  lines: oldLines.map(({ template, code, isTotal, formula }) => ({
    id: `${template} ${code}`,
    template,
    code,
    isTotal,
    formula,
  })),
  accounts: [
    ...new Set(
      [...oldRows, ...changes.added].flatMap((row) => [row.accountCode, row.contraAccountCode]),
    ),
  ].flatMap((code) => (code === null ? [] : [refOf(code)])),
  rows: oldRows
    .filter(({ template }) => template !== 'B03')
    .map((row) =>
      rowOf(`${row.template} ${row.code}`, row.accountCode ?? '', {
        method: row.method,
        term: row.term,
        sign: row.sign,
        contraAccountId: row.contraAccountCode,
        contraAccount: row.contraAccountCode === null ? null : refOf(row.contraAccountCode),
      }),
    ),
};
const planOf = (over: Partial<IReportCatalogs> = {}) =>
  planReportLines({ ...catalogs, ...over }, changes);
/** The preloaded rows, the one of `account` on `line` changed. */
const editRow = (line: string, account: string, over: Partial<TReportLineAccountRow>) =>
  catalogs.rows.map((row) =>
    row.reportLineId === line && row.accountId === account ? { ...row, ...over } : row,
  );

describe('findReportLineChanges: the two files of the reports (US-13 bước 2)', () => {
  it('H09 finds one line, twelve rows to change and nine to add', () => {
    expect(changes.lines).toEqual([
      {
        template: 'B01',
        code: '411',
        before: { isTotal: true, formula: '411a + 411b' },
        after: { isTotal: false, formula: null },
      },
    ]);
    expect(changes.changed).toHaveLength(12);
    expect(changes.added).toHaveLength(9);
    expect(
      changes.changed.map(({ before, after }) => [
        before.accountCode,
        `${before.code} -> ${after.code}`,
        before.method === after.method,
        `${before.term} -> ${after.term}`,
      ]),
    ).toEqual(
      expect.arrayContaining([
        ['2288', '125 -> 165', true, 'NONE -> NONE'],
        ['1383', '135 -> 163', true, 'NONE -> NONE'],
        ['1282', '123 -> 123', true, 'NONE -> SHORT'],
        ['1288', '123 -> 123', true, 'NONE -> SHORT'],
        ['131', '211 -> 211', false, 'LONG -> LONG'],
        ['331', '311 -> 311', false, 'SHORT -> SHORT'],
      ]),
    );
    expect(
      changes.added.map((row) => [row.template, row.code, row.accountCode, row.contraAccountCode]),
    ).toEqual([
      ['B01', '215', '3388', null],
      ['B01', '265', '1282', null],
      ['B01', '265', '1288', null],
      ['B01', '411', '4111', null],
      ['B02', '24', '635', '1111'],
      ['B02', '24', '635', '1121'],
      ['B02', '24', '635', '242'],
      ['B02', '24', '635', '3388'],
      ['B02', '24', '635', '3411'],
    ]);
  });
});

describe('planReportLines (US-13 bước 2)', () => {
  it('H09 changes 22 rows, each with its line of the log', () => {
    const plan = planOf();
    const texts = plan.changes.map(({ text }) => text);

    expect(plan.changes).toHaveLength(22);
    expect(texts[0]).toBe(
      'Chỉ tiêu 411 của B01, Dòng tổng: Có -> Không; Công thức: 411a + 411b -> trống',
    );
    expect(texts).toEqual(
      expect.arrayContaining([
        'Dòng gắn 2288 ở chỉ tiêu 125 của B01, Chỉ tiêu: 125 -> 165',
        'Dòng gắn 1282 ở chỉ tiêu 123 của B01, Kỳ hạn: Không tách -> Ngắn hạn',
        'Dòng gắn 131 ở chỉ tiêu 131 của B01, Cách lấy số: Tổng dư Nợ chi tiết theo đối tác -> Tổng dư Nợ chi tiết từng đối tượng',
        'thêm dòng gắn 3388 vào chỉ tiêu 215 của B01: Tổng dư Nợ chi tiết từng đối tượng, Dài hạn',
        'thêm dòng gắn 635 vào chỉ tiêu 24 của B02: Phát sinh Nợ không kể kết chuyển, đối ứng 1111, Không tách',
      ]),
    );
    const moved = plan.changes.find(({ text }) => text.includes('2288'))?.entry;
    expect(moved).toMatchObject({
      action: EAuditAction.Update,
      before: { reportLineCode: '125', accountCode: '2288' },
      after: { reportLineId: 'B01 165', reportLineCode: '165', accountCode: '2288' },
    });
    expect([plan.kept, plan.upToDate, plan.missing, plan.notes]).toEqual([[], [], [], []]);
  });

  it('E24 keeps a row a user edited, and says what it holds', () => {
    const plan = planOf({
      rows: editRow('B01 131', '131', { method: EReportLineMethod.DebitTurnover }),
    });

    expect(plan.kept).toEqual([
      'Dòng gắn 131 ở chỉ tiêu 131 của B01 đã được sửa, đang có: chỉ tiêu 131, Phát sinh Nợ, Ngắn hạn',
    ]);
    expect(plan.changes).toHaveLength(21);
  });

  it('E52 keeps a row whose account a user changed, and says which row it may be', () => {
    const swapped = { accountId: '2281', account: refOf('2281') };
    const plan = planOf({ rows: editRow('B01 125', '2288', swapped) });

    expect(plan.kept).toEqual([
      'Dòng gắn 2288 ở chỉ tiêu 125 của B01 có thể đã được đổi tài khoản, đang có: tài khoản 2281, chỉ tiêu 125, Dư Nợ, Không tách',
    ]);
    expect(plan.missing).toEqual([]);
    expect(plan.changes).toHaveLength(21);
  });

  it('E52 says so too when the new account is one the file gives the line already', () => {
    const swapped = {
      accountId: '1388',
      account: refOf('1388'),
      method: EReportLineMethod.NetBalance,
    };
    const plan = planOf({ rows: editRow('B01 135', '1383', swapped) });

    expect(plan.missing).toEqual([
      'Dòng gắn 1383 ở chỉ tiêu 135 của B01 (có thể người dùng đã đổi tài khoản của dòng này)',
    ]);
    expect(plan.changes).toHaveLength(21);
  });

  it('E25 leaves a row a user already made as it should be', () => {
    const plan = planOf({ rows: editRow('B01 123', '1282', { term: EReportTerm.Short }) });

    expect(plan.upToDate).toEqual(['Dòng gắn 1282 ở chỉ tiêu 123 của B01, Kỳ hạn: Ngắn hạn']);
    expect(plan.changes).toHaveLength(21);
  });

  it('changes a row whose sign alone a user edited, and keeps that sign', () => {
    const plan = planOf({ rows: editRow('B01 123', '1282', { sign: EReportSign.Minus }) });
    const entry = plan.changes.find(({ text }) => text.startsWith('Dòng gắn 1282'))?.entry;

    expect(entry?.after).toMatchObject({ term: 'SHORT', sign: 'MINUS' });
  });

  it('E26 adds no second row beside the one a user added', () => {
    const plan = planOf({
      rows: [
        ...catalogs.rows,
        rowOf('B01 215', '3388', {
          method: EReportLineMethod.DebitBalanceByObject,
          term: EReportTerm.Long,
          isSeeded: false,
        }),
      ],
    });

    expect(plan.kept).toEqual([
      'người dùng đã tự thêm dòng gắn 3388 vào chỉ tiêu 215 của B01 (chỉ tiêu 215, Tổng dư Nợ chi tiết từng đối tượng, Dài hạn)',
    ]);
    expect(plan.changes).toHaveLength(21);
  });

  it('E27 moves no row onto one a user added, and prints both', () => {
    const plan = planOf({
      rows: [...catalogs.rows, rowOf('B01 163', '1383', { isSeeded: false })],
    });

    expect(plan.kept).toEqual([
      'Dòng gắn 1383 ở chỉ tiêu 135 của B01: nơi đến đã có dòng người dùng tự thêm (chỉ tiêu 163, Dư Nợ, Không tách). Giữ cả dòng nạp sẵn (chỉ tiêu 135, Dư Nợ, Không tách)',
    ]);
    expect(plan.changes).toHaveLength(21);
  });

  it('names what the rows point to and is gone', () => {
    const plan = planOf({
      accounts: catalogs.accounts.filter(({ code }) => code !== '4111'),
      rows: catalogs.rows.filter(({ accountId }) => accountId !== '2288'),
    });

    expect(plan.missing).toEqual([
      'Dòng gắn 2288 ở chỉ tiêu 125 của B01 (có thể người dùng đã đổi tài khoản của dòng này)',
      'Tài khoản 4111, của dòng gắn 4111 vào chỉ tiêu 411 của B01',
    ]);
    expect(plan.changes).toHaveLength(20);
  });
});
