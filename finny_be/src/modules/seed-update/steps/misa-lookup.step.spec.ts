import { EAuditAction, EAuditObjectType } from '@finny/shared';
import { ISeedTargetAccount } from '../seed-target-accounts';
import { ILookupChange, ILookupRow, planMisaLookup } from './misa-lookup.step';

const CHANGES: ILookupChange[] = [
  { code: '334', before: null, after: '3341', isNewAccount: false },
  { code: '1368', before: '1368', after: '1388', isNewAccount: false },
  { code: '5112', before: null, after: '5112', isNewAccount: true },
];
const refOf = (code: string) => ({ id: `id-${code}`, code });
const rowOf = (code: string, finny: string | null, isEdited = false): ILookupRow => ({
  id: `row-${code}`,
  code,
  finnyAccount: finny === null ? null : refOf(finny),
  isEdited,
});
const ROWS = [rowOf('334', null), rowOf('1368', '1368'), rowOf('5112', null)];
const target = (code: string, problem: string | null = null): ISeedTargetAccount => ({
  ...refOf(code),
  problem,
});
const TARGETS = [target('3341'), target('1388'), target('5112')];
const planOf = (rows: ILookupRow[] = ROWS, targets: ISeedTargetAccount[] = TARGETS) =>
  planMisaLookup(rows, targets, CHANGES);
const withRow = (row: ILookupRow) => ROWS.map((other) => (other.code === row.code ? row : other));

describe('planMisaLookup (US-13 bước 5)', () => {
  it('H16 changes the rows still as they were loaded', () => {
    const plan = planOf();

    expect(plan.changes.map(({ text }) => text)).toEqual([
      'Tài khoản MISA cũ 334, Tài khoản Finny: trống -> 3341',
      'Tài khoản MISA cũ 1368, Tài khoản Finny: 1368 -> 1388',
      'Tài khoản MISA cũ 5112, Tài khoản Finny: trống -> 5112',
    ]);
    expect(plan.changes[1]?.entry).toMatchObject({
      action: EAuditAction.Update,
      objectType: EAuditObjectType.MisaAccount,
      objectId: 'row-1368',
      before: { finnyAccountId: 'id-1368', finnyAccountCode: '1368' },
      after: { finnyAccountId: 'id-1388', finnyAccountCode: '1388' },
    });
  });

  it('E40 keeps the account a user chose, and leaves one they made right', () => {
    const plan = planOf([
      rowOf('334', '3348', true),
      rowOf('1368', '1388', true),
      rowOf('5112', null),
    ]);

    expect(plan.kept).toEqual(['Tài khoản MISA cũ 334 đã được sửa, đang có Tài khoản Finny: 3348']);
    expect(plan.upToDate).toEqual(['Tài khoản MISA cũ 1368, Tài khoản Finny: 1388']);
    expect(plan.changes).toHaveLength(1);
  });

  it('E41 keeps a row a user edited back to the account it was loaded with', () => {
    const plan = planOf(withRow(rowOf('1368', '1368', true)));

    expect(plan.kept).toEqual([
      'Tài khoản MISA cũ 1368 đã được sửa, đang có Tài khoản Finny: 1368',
    ]);
    expect(plan.changes).toHaveLength(2);
  });

  it('E42 names the account a row waits for', () => {
    const plan = planOf(ROWS, [target('3341'), target('1388')]);

    expect(plan.missing).toEqual([
      'Tài khoản 5112, đích của dòng tra tài khoản MISA cũ 5112 (bước account-chart-23-12 thêm tài khoản này)',
    ]);
    expect(plan.changes).toHaveLength(2);
    expect(planOf(ROWS, TARGETS.slice(1)).missing).toEqual([
      'Tài khoản 3341, đích của dòng tra tài khoản MISA cũ 334',
    ]);
  });

  it('R16 changes no row to an account entries are not posted to, and says why', () => {
    const plan = planOf(ROWS, [target('3341', 'đang Ngừng dùng'), target('1388'), target('5112')]);

    expect(plan.pending).toEqual([
      'Tài khoản MISA cũ 334 không đổi: tài khoản đích 3341 đang Ngừng dùng',
    ]);
    expect(plan.changes).toHaveLength(2);
  });

  it('E44 finds nothing left, whatever became of the target since', () => {
    const plan = planOf(
      [rowOf('334', '3341'), rowOf('1368', '1388'), rowOf('5112', '5112')],
      [target('3341', 'đang Ngừng dùng'), target('1388'), target('5112')],
    );

    expect(plan).toMatchObject({ changes: [], pending: [], kept: [] });
    expect(plan.upToDate).toHaveLength(3);
  });

  it('names a row that is gone', () => {
    expect(planOf(ROWS.slice(1)).missing).toEqual(['Tài khoản MISA cũ 334']);
  });
});
