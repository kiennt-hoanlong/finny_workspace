import { EAuditAction } from '@finny/shared';
import { CashFlowDirection } from '@prisma/client';
import {
  ISeedCashFlowMapping,
  toSeedCashFlowMappings,
} from '../../cash-flow-mappings/cash-flow-mapping-seed.rules';
import { TCashFlowMappingRow } from '../../cash-flow-mappings/cash-flow-mapping.view';
import { readNewSeedRows, readOldSeedRows } from '../seed-files';
import { findAddedMappings, findRemovedMappings, TMappingRow } from './cash-flow-mapping-changes';
import { planMappingRemovals } from './cash-flow-mappings-413.step';
import { IMappingCatalogs, planMappings } from './cash-flow-mappings.step';

const FILE = 'nap-san-anh-xa-luu-chuyen-tien.csv';
const before = toSeedCashFlowMappings(readOldSeedRows(FILE));
const after = toSeedCashFlowMappings(readNewSeedRows(FILE));
const added = findAddedMappings(before, after);
const removed = findRemovedMappings(before, after);

const refOf = (code: string) => ({ id: code, code, name: code });
const rowOf = (seed: ISeedCashFlowMapping, over: Partial<TMappingRow> = {}): TMappingRow => ({
  id: [seed.direction, seed.accountCode, seed.entryCode].join(' '),
  direction: seed.direction,
  contraAccountId: seed.accountCode,
  sampleEntryId: seed.entryCode,
  reportLineId: seed.lineCode,
  isExcluded: seed.lineCode === null,
  isSeeded: true,
  updatedAt: new Date(0),
  contraAccount: refOf(seed.accountCode),
  sampleEntry: seed.entryCode === null ? null : refOf(seed.entryCode),
  reportLine: seed.lineCode === null ? null : refOf(seed.lineCode),
  updatedBy: null,
  updatedById: null,
  ...over,
});
const activeOf = (codes: readonly (string | null)[]) =>
  [...new Set(codes)].flatMap((code) =>
    code === null ? [] : [{ ...refOf(code), isActive: true }],
  );
const catalogs: IMappingCatalogs = {
  accounts: activeOf(after.map(({ accountCode }) => accountCode)),
  entries: activeOf(after.map(({ entryCode }) => entryCode)),
  lines: activeOf(after.map(({ lineCode }) => lineCode)),
  rows: before.map((row) => rowOf(row)),
};
const { INFLOW, OUTFLOW } = CashFlowDirection;
const planOf = (over: Partial<IMappingCatalogs> = {}) =>
  planMappings({ ...catalogs, ...over }, added);

describe('the two files of the cash flow mapping (US-13 bước 4a, 4b)', () => {
  it('H14, H15 differ by eleven rows added and the two of 413', () => {
    expect(added).toHaveLength(11);
    expect(removed).toEqual([
      { direction: INFLOW, accountCode: '413', entryCode: null, lineCode: '61' },
      { direction: OUTFLOW, accountCode: '413', entryCode: null, lineCode: '61' },
    ]);
  });
});

describe('planMappings (US-13 bước 4a)', () => {
  it('H14 adds eleven rows of Finny, edited by nobody', () => {
    const plan = planOf();

    expect(plan.changes.map(({ text }) => text)).toEqual(
      expect.arrayContaining([
        'thêm dòng nối Tiền vào, 515, NV052: chỉ tiêu 06',
        'thêm dòng nối Tiền ra, 171: chỉ tiêu 23',
      ]),
    );
    expect(plan.changes).toHaveLength(11);
    expect(plan.changes.every(({ entry }) => entry?.action === EAuditAction.Create)).toBe(true);
    expect(plan.changes.find(({ text }) => text.includes('NV052'))?.entry?.after).toMatchObject({
      direction: 'IN',
      contraAccountCode: '515',
      sampleEntryCode: 'NV052',
      reportLineCode: '06',
      isExcluded: false,
    });
  });

  it('E35 adds nothing where a user added a row, or changed the line of one of Finny', () => {
    const plan = planOf({
      rows: [
        ...catalogs.rows,
        rowOf(
          { direction: OUTFLOW, accountCode: '151', entryCode: null, lineCode: '21' },
          { isSeeded: false },
        ),
        rowOf({ direction: OUTFLOW, accountCode: '155', entryCode: null, lineCode: '07' }),
      ],
    });

    expect(plan.kept).toEqual([
      'người dùng đã tự thêm dòng nối Tiền ra, 151, đang vào chỉ tiêu 21',
      'dòng nối Tiền ra, 155 đã được sửa, đang vào chỉ tiêu 07',
    ]);
    expect(plan.changes).toHaveLength(9);
  });

  it('E37 finds the eleven rows it added', () => {
    const plan = planOf({ rows: after.map((row) => rowOf(row)) });

    expect(plan.changes).toEqual([]);
    expect(plan.upToDate).toHaveLength(11);
    expect(plan.upToDate).toContain('dòng nối Tiền ra, 151: chỉ tiêu 02');
  });

  it('names what a row points to and is gone, or out of use', () => {
    const plan = planOf({
      accounts: catalogs.accounts
        .filter(({ code }) => code !== '157')
        .map((account) => ({ ...account, isActive: account.code !== '352' })),
      entries: [],
    });

    expect(plan.missing).toEqual([
      'Nghiệp vụ mẫu NV052, của dòng nối Tiền vào, 515, NV052',
      'Tài khoản 157, của dòng nối Tiền ra, 157',
    ]);
    expect(plan.notes).toEqual(['Không thêm dòng nối Tiền ra, 352: 352 đang Ngừng dùng']);
    expect(plan.changes).toHaveLength(8);
  });
});

describe('planMappingRemovals (US-13 bước 4b)', () => {
  const planOf413 = (rows: TMappingRow[]) => planMappingRemovals(rows, removed);

  it('H15 removes the two rows of 413, logging what they held', () => {
    const { changes } = planOf413(catalogs.rows);

    expect(changes.map(({ text }) => text)).toEqual([
      'xóa dòng nối Tiền vào, 413: chỉ tiêu 61',
      'xóa dòng nối Tiền ra, 413: chỉ tiêu 61',
    ]);
    expect(changes[0]?.entry).toMatchObject({
      action: EAuditAction.Delete,
      before: { contraAccountCode: '413', reportLineCode: '61' },
      after: null,
    });
  });

  it('E38 removes one a user edited too, and says so', () => {
    const line: TCashFlowMappingRow['reportLine'] = refOf('07');
    const { changes } = planOf413(
      catalogs.rows.map((row) =>
        row.contraAccountId === '413' && row.direction === INFLOW
          ? { ...row, reportLineId: '07', reportLine: line, updatedById: 'ktt' }
          : row,
      ),
    );

    expect(changes[0]?.text).toBe(
      'xóa dòng nối Tiền vào, 413: chỉ tiêu 07. Dòng này đã có người sửa, vẫn xóa theo quyết định của chủ dự án',
    );
    expect(changes).toHaveLength(2);
  });

  it('E39 has nothing left to remove', () => {
    expect(planOf413([])).toMatchObject({
      changes: [],
      upToDate: ['không còn dòng nối Tiền vào, 413', 'không còn dòng nối Tiền ra, 413'],
    });
  });

  it('keeps a row of 413 that is not of Finny', () => {
    const own = catalogs.rows.map((row) => ({ ...row, isSeeded: false }));

    expect(planOf413(own)).toMatchObject({ changes: [] });
    expect(planOf413(own).kept).toHaveLength(2);
  });
});
