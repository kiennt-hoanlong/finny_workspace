import { readFileSync } from 'node:fs';
import path from 'node:path';
import { CashFlowDirection } from '@prisma/client';
import { parseCsv } from '../accounts/account-seed.rules';
import { composeCashFlowMappingsSql, toSeedCashFlowMappings } from './cash-flow-mapping-seed.rules';

const read = (folder: string) =>
  toSeedCashFlowMappings(
    parseCsv(
      readFileSync(
        path.resolve(
          __dirname,
          '../../../prisma/seed-data',
          folder,
          'nap-san-anh-xa-luu-chuyen-tien.csv',
        ),
        'utf8',
      ),
    ),
  );
const rows = read('');

describe('toSeedCashFlowMappings (QT-90 e, Bảng 4.19b)', () => {
  it('H03 reads 84 rows: 32 in, 52 out, 6 "Không tính"', () => {
    expect(rows).toHaveLength(84);
    expect(rows.filter(({ direction }) => direction === CashFlowDirection.INFLOW)).toHaveLength(32);
    expect(rows.filter(({ lineCode }) => lineCode === null)).toHaveLength(6);
  });

  it('H03 sends 515 to 26 under NV051 and to 27 without it', () => {
    expect(rows.filter(({ accountCode }) => accountCode === '515')).toEqual([
      { direction: 'INFLOW', accountCode: '515', entryCode: null, lineCode: '27' },
      { direction: 'INFLOW', accountCode: '515', entryCode: 'NV051', lineCode: '26' },
    ]);
  });

  it('US-13 H15 the table of 23/12/2026 has 93 rows: 33 in, 60 out, 6 "Không tính", none for 413', () => {
    const newRows = read('2026-12-23');

    expect(newRows).toHaveLength(93);
    expect(newRows.filter(({ direction }) => direction === CashFlowDirection.INFLOW)).toHaveLength(
      33,
    );
    expect(newRows.filter(({ lineCode }) => lineCode === null)).toHaveLength(6);
    expect(newRows.filter(({ lineCode }) => lineCode === '61')).toEqual([]);
    const keys = newRows.map((row) => [row.direction, row.accountCode, row.entryCode].join());
    expect(new Set(keys).size).toBe(93);
  });

  it('E02 names the rows it leaves out in a WARNING', () => {
    const sql = composeCashFlowMappingsSql(rows);

    expect(sql).toContain('RAISE WARNING');
    expect(sql).toContain("('INFLOW', '515', 'NV051', '26')");
    expect(sql).toContain("('OUTFLOW', '111', NULL, NULL)");
  });
});
