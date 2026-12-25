import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseCsv } from '../accounts/account-seed.rules';
import {
  composeMisaSeedSql,
  MISA_RULES_2026_12_23,
  toSeedMisaAccounts,
} from './misa-account-seed.rules';

const PRISMA_DIR = path.join(__dirname, '../../../prisma');

const readRows = (file: string): string[][] =>
  parseCsv(readFileSync(path.join(PRISMA_DIR, 'seed-data', file), 'utf8'));

/** The chart file with only what the lookup reads: code, parent, "Tài khoản MISA cũ". */
const chart = (...accounts: [code: string, parent: string, misa: string][]): string[][] => [
  ['Số hiệu tài khoản'],
  ...accounts.map(([code, parent, misa]) => {
    const row = Array.from({ length: 17 }, () => '');
    row[0] = code;
    row[3] = parent;
    row[16] = misa;
    return row;
  }),
];

const misa = (...codes: string[]): string[][] => [
  ['Số hiệu tài khoản MISA', 'Tên tài khoản MISA'],
  ...codes.map((code) => [code, `Tên ${code}`]),
];

const finnyCodeOf = (code: string, accounts: string[][]): string | null | undefined =>
  toSeedMisaAccounts(misa(code), accounts)[0]?.finnyCode;

describe('the seeded lookup of old MISA accounts (QT-30 b, c)', () => {
  it('takes the only postable account that answers to the MISA account', () => {
    expect(finnyCodeOf('3385', chart(['3386', '', '3385'], ['3385', '', '3384']))).toBe('3386');
  });

  it('takes the account with the same code before any other', () => {
    expect(finnyCodeOf('154', chart(['621', '', '154'], ['154', '', '154']))).toBe('154');
  });

  it('stays empty when several accounts answer and none has the same code', () => {
    const accounts = chart(['334', '', '334'], ['3341', '334', '334'], ['3348', '334', '334']);

    expect(finnyCodeOf('334', accounts)).toBeNull();
  });

  it('stays empty when no account answers', () => {
    expect(finnyCodeOf('5118', chart(['511', '', '5113']))).toBeNull();
  });

  it('gives a child without a value the value of the nearest parent that has one', () => {
    const accounts = chart(['821', '', '821'], ['8211', '821', ''], ['82111', '8211', '']);

    expect(finnyCodeOf('821', accounts)).toBe('82111');
  });

  it.each(['2295', '8212'])('%s without a value does not take the one of its parent', (code) => {
    const parent = code.slice(0, -1);

    expect(finnyCodeOf(parent, chart([parent, '', parent], [code, parent, '']))).toBeNull();
  });

  it('neither does a child of 215', () => {
    const accounts = chart(['21', '', '21'], ['215', '21', ''], ['2152', '215', '']);

    expect(finnyCodeOf('21', accounts)).toBeNull();
  });

  it('reads every MISA account a cell names', () => {
    expect(finnyCodeOf('1122', chart(['112', '', '1121; 1122']))).toBe('112');
  });

  it('takes 4111 although it has children (QT-64)', () => {
    const accounts = chart(['4111', '', '4111'], ['41111', '4111', '4111']);

    expect(finnyCodeOf('4111', accounts)).toBe('4111');
  });

  it('issue #66: 6422 does not take the account with the same code', () => {
    const accounts = chart(['642', '', '6422'], ['6421', '642', '6422'], ['6422', '642', '6422']);

    expect(finnyCodeOf('6422', accounts)).toBeNull();
  });

  it('refuses a MISA code written twice', () => {
    expect(() => toSeedMisaAccounts(misa('111', '111'), chart())).toThrow('111');
  });

  it('refuses a chart file without the MISA column', () => {
    expect(() => toSeedMisaAccounts(misa('111'), [['Số hiệu'], ['111', 'Tiền mặt']])).toThrow(
      '111',
    );
  });

  describe('the files of the BA', () => {
    const accounts = toSeedMisaAccounts(
      readRows('nap-san-tai-khoan-misa.csv'),
      readRows('nap-san-tai-khoan-tt99.csv'),
    );
    const finnyOf = (code: string) => accounts.find((account) => account.code === code)?.finnyCode;

    it('H14 give 118 rows, 90 with an account and 28 without', () => {
      expect(accounts).toHaveLength(118);
      expect(accounts.filter(({ finnyCode }) => finnyCode !== null)).toHaveLength(90);
    });

    it.each([
      ['3385', '3386'],
      ['1122', '1122'],
      ['4111', '4111'],
      ['13881', '113'],
      ['154', '154'],
      ['1361', '1361'],
      ['6422', null],
      ['6421', null],
      ['334', null],
      ['229', null],
      ['5118', null],
      ['511', null],
      ['821', null],
    ])('H14 %s gives %s', (code, finnyCode) => {
      expect(finnyOf(code)).toBe(finnyCode);
    });

    it('H15 the migration is what the files give, word for word', () => {
      const migration = readFileSync(
        path.join(PRISMA_DIR, 'migrations/20261223090100_fin02_seed_misa_accounts/migration.sql'),
        'utf8',
      );

      expect(migration.endsWith(`\n${composeMisaSeedSql(accounts)}\n`)).toBe(true);
    });
  });

  describe('US-13: the rules of QT-30 c as of 23/12/2026', () => {
    const misaRows = readRows('nap-san-tai-khoan-misa.csv');
    const newChart = readRows('2026-12-23/nap-san-tai-khoan-tt99.csv');
    /** 4131, 4132 stay in the chart until TASK-1306. */
    const chartNow = [
      ...newChart,
      ...readRows('nap-san-tai-khoan-tt99.csv').filter(([code]) =>
        ['4131', '4132'].includes(code ?? ''),
      ),
    ];
    const before = toSeedMisaAccounts(misaRows, readRows('nap-san-tai-khoan-tt99.csv'));
    const changesOf = (chartRows: string[][]) =>
      toSeedMisaAccounts(misaRows, chartRows, MISA_RULES_2026_12_23)
        .map(({ code, finnyCode }, index) => [code, before[index]?.finnyCode, finnyCode])
        .filter(([, was, now]) => was !== now);
    const filledOf = (chartRows: string[][]) =>
      toSeedMisaAccounts(misaRows, chartRows, MISA_RULES_2026_12_23).filter(
        ({ finnyCode }) => finnyCode !== null,
      ).length;

    it('H16 change seven rows while 4131 and 4132 are in the chart: 95 filled, 23 empty', () => {
      expect(new Set(changesOf(chartNow).map((row) => row.join()))).toEqual(
        new Set([
          '1368,1368,1388',
          '334,,3341',
          '3368,3368,3388',
          '3524,,3525',
          '5112,,5112',
          '5118,,5118',
          '821,,82111',
        ]),
      );
      expect(filledOf(chartNow)).toBe(95);
    });

    it('fill 413 too once they are gone: 96 filled, 22 empty', () => {
      expect(changesOf(newChart)).toHaveLength(8);
      expect(changesOf(newChart)).toContainEqual(['413', null, '413']);
      expect(filledOf(newChart)).toBe(96);
    });

    it('refuse an exception to an account that is not in the chart', () => {
      const withoutTarget = newChart.filter(([code]) => code !== '1388');

      expect(() => toSeedMisaAccounts(misaRows, withoutTarget, MISA_RULES_2026_12_23)).toThrow(
        '1388',
      );
    });
  });

  it('writes the target as the shared account of that code, and doubles a quote', () => {
    const sql = composeMisaSeedSql([
      { code: '3385', name: "Bảo hiểm 'BHTN'", finnyCode: '3386' },
      { code: '334', name: 'Phải trả người lao động', finnyCode: null },
    ]);

    expect(sql).toContain("'Bảo hiểm ''BHTN'''");
    expect(sql).toContain(
      '(SELECT "id" FROM "accounts" WHERE "code" = \'3386\' AND "companyId" IS NULL)',
    );
    expect(sql).toContain("'334', 'Phải trả người lao động', NULL");
  });
});
