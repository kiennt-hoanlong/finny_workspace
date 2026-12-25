import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  EReportLineMethod,
  EReportSign,
  EReportTemplate,
  EReportTerm,
  takesContraAccount,
  getReportLineMethods,
  getReportTerms,
  TReportAccount,
} from '@finny/shared';
import {
  DEFAULT_ATTRIBUTES,
  SEEDED_ATTRIBUTES,
  SEEDED_NATURES,
} from '../../testing/report-attributes.fixtures';
import { parseCsv, toSeedAccounts } from '../accounts/account-seed.rules';
import {
  composeReportLineAccountsSql,
  composeReportLinesSql,
  toSeedReportLineAccounts,
  toSeedReportLines,
} from './report-line-seed.rules';

const read = (name: string): string[][] =>
  parseCsv(readFileSync(path.resolve(__dirname, '../../../prisma/seed-data', name), 'utf8'));

const lines = toSeedReportLines(read('nap-san-mau-bao-cao.csv'));
const accounts = toSeedReportLineAccounts(read('nap-san-dong-gan-chi-tieu.csv'));

describe('toSeedReportLines (QT-24, nap-san-mau-bao-cao.csv)', () => {
  it('H01 reads 174 lines: 126 of B01, 21 of B02, 27 of B03', () => {
    const countOf = (template: EReportTemplate) =>
      lines.filter((line) => line.template === template).length;

    expect(lines).toHaveLength(174);
    expect([countOf('B01'), countOf('B02'), countOf('B03')]).toEqual([126, 21, 27]);
  });

  it('H01 gives every total line its formula, and brackets to 16 lines', () => {
    expect(lines.filter(({ isTotal }) => isTotal)).toHaveLength(39);
    expect(lines.every(({ isTotal, formula }) => isTotal === (formula !== null))).toBe(true);
    expect(lines.filter(({ isNegative }) => isNegative)).toHaveLength(16);
  });

  it('H01 keeps the tree of B01, B02 and B03 flat (QT-24 e)', () => {
    const roots = lines.filter(
      ({ template, parentCode }) => template === EReportTemplate.B01 && parentCode === null,
    );

    expect(roots.map(({ code }) => code)).toEqual(['100', '200', '280', '300', '400', '440']);
    expect(
      lines.filter(({ template }) => template !== EReportTemplate.B01).map((l) => l.parentCode),
    ).toEqual(Array.from({ length: 48 }, () => null));
  });

  it('refuses a line whose parent is not in its statement', () => {
    const header = [
      'Mẫu',
      'Thứ tự',
      'Mã số',
      'Tên',
      'Dòng tổng',
      'Công thức',
      'Ghi âm',
      'Cấp trên',
    ];

    expect(() =>
      toSeedReportLines([header, ['B01', '1', '111', 'Tiền', 'Không', '', 'Không', '110']]),
    ).toThrow('B01 111: its parent 110 is not in the file');
  });
});

describe('toSeedReportLineAccounts (QT-24 c, nap-san-dong-gan-chi-tieu.csv)', () => {
  it('H02 reads 155 rows, the 21 of B03 without an account (QT-91 b)', () => {
    const ofB03 = accounts.filter(({ template }) => template === EReportTemplate.B03);

    expect(accounts).toHaveLength(155);
    expect(ofB03).toHaveLength(21);
    ofB03.forEach((row) => {
      expect(row).toMatchObject({
        accountCode: null,
        method: EReportLineMethod.CashFlowLine,
        contraAccountCode: null,
        sign: EReportSign.Plus,
        term: EReportTerm.None,
      });
    });
    expect(ofB03.map(({ code }) => code)).not.toContain('60');
  });

  it('H02 takes insurance and union fees account by account, never net (issue #77)', () => {
    const codes = ['3382', '3383', '3384', '3386'];
    const rowsOf = (code: string) =>
      accounts
        .filter((row) => row.template === EReportTemplate.B01 && row.code === code)
        .filter(({ accountCode }) => codes.includes(accountCode ?? ''))
        .map(({ accountCode, method }) => [accountCode, method]);

    expect(rowsOf('135')).toEqual(
      codes.map((code) => [code, EReportLineMethod.DebitBalanceBySubAccount]),
    );
    expect(rowsOf('320')).toEqual(
      codes.map((code) => [code, EReportLineMethod.CreditBalanceBySubAccount]),
    );
  });

  it('E04 holds no row of B01, B02 the rules of the form would refuse', () => {
    const chart = new Map(
      toSeedAccounts(read('nap-san-tai-khoan-tt99.csv')).accounts.map(
        ({ code, balanceNature }): [string, TReportAccount] => [
          code,
          {
            ...DEFAULT_ATTRIBUTES,
            ...SEEDED_ATTRIBUTES[code],
            balanceNature: SEEDED_NATURES[code] ?? balanceNature,
          },
        ],
      ),
    );
    const refused = accounts.filter((row) => {
      if (row.accountCode === null) return false;
      const account = chart.get(row.accountCode) ?? null;
      return !(
        getReportLineMethods(account).includes(row.method) &&
        getReportTerms(account).includes(row.term) &&
        (row.contraAccountCode === null || takesContraAccount(row.template, row.method))
      );
    });

    expect(refused).toEqual([]);
  });

  it('refuses a word the file should not hold', () => {
    const header = ['Mẫu', 'Mã số', 'Tài khoản', 'Cách lấy số', 'Đối ứng', 'Dấu', 'Kỳ hạn'];

    expect(() =>
      toSeedReportLineAccounts([header, ['B01', '111', '111', 'Dư', '', 'Cộng', 'Không tách']]),
    ).toThrow('B01 111: "Dư" is not a value of Cách lấy số');
  });
});

describe('US-13: the files of 23/12/2026', () => {
  const newLines = toSeedReportLines(read('2026-12-23/nap-san-mau-bao-cao.csv'));
  const newAccounts = toSeedReportLineAccounts(read('2026-12-23/nap-san-dong-gan-chi-tieu.csv'));

  it('H09 holds 164 rows; 411 is no total, 38 others still have their formula', () => {
    expect(newAccounts).toHaveLength(164);
    expect(newLines).toHaveLength(174);
    expect(newLines.filter(({ isTotal }) => isTotal)).toHaveLength(38);
    expect(newLines.find(({ template, code }) => template === 'B01' && code === '411')).toEqual(
      expect.objectContaining({ isTotal: false, formula: null }),
    );
  });

  it('H11, E23 holds no row of B01, B02 the rules of the form would refuse', () => {
    const chart = new Map(
      toSeedAccounts(read('2026-12-23/nap-san-tai-khoan-tt99.csv')).accounts.map((account) => [
        account.code,
        account,
      ]),
    );
    const ofForm = newAccounts.filter(({ accountCode }) => accountCode !== null);
    const refused = ofForm.filter((row) => {
      const account = chart.get(row.accountCode ?? '') ?? null;
      return !(
        account !== null &&
        getReportLineMethods(account).includes(row.method) &&
        getReportTerms(account).includes(row.term) &&
        (row.contraAccountCode === null || takesContraAccount(row.template, row.method))
      );
    });

    expect(ofForm).toHaveLength(143);
    expect(refused).toEqual([]);
  });

  it('H10 leaves 28 lines of B01, B02 without a row: 125 is one, 165 and 411 are not', () => {
    const assigned = new Set(newAccounts.map(({ template, code }) => `${template} ${code}`));
    const empty = newLines
      .filter(({ template, isTotal }) => template !== EReportTemplate.B03 && !isTotal)
      .map(({ template, code }) => `${template} ${code}`)
      .filter((line) => !assigned.has(line));

    expect(empty).toHaveLength(28);
    expect(empty).toContain('B01 125');
    expect(empty).not.toContain('B01 165');
    expect(empty).not.toContain('B01 411');
  });
});

describe('the SQL of the migration', () => {
  it('H01 writes each line and each parent once', () => {
    const sql = composeReportLinesSql(lines);

    expect(sql).toContain('ON CONFLICT ("template", "code") DO UPDATE');
    expect(sql).toContain("('B01', '110', 'I. Tiền và các khoản tương đương tiền'");
    expect(sql).toContain("('B01', '111', '110')");
  });

  it('E02 names the rows it leaves out in a WARNING', () => {
    const sql = composeReportLineAccountsSql(accounts);

    expect(sql).toContain('RAISE WARNING');
    expect(sql).toContain("('B01', '111', '111', 'DEBIT_BALANCE', NULL, 'PLUS', 'NONE')");
    expect(sql).toContain("('B03', '02', NULL, 'CASH_FLOW_LINE', NULL, 'PLUS', 'NONE')");
  });
});
