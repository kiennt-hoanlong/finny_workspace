import { ACCOUNT_TRACKING_FIELDS, EAuditAction, EBalanceNature } from '@finny/shared';
import { ISeedAccount, toSeedAccounts } from '../../accounts/account-seed.rules';
import { readNewSeedRows, readOldSeedRows } from '../seed-files';
import { findChartChanges, IChartAccount, planAccountChart } from './account-chart.step';

const FILE = 'nap-san-tai-khoan-tt99.csv';
const before = toSeedAccounts(readOldSeedRows(FILE)).accounts;
const after = toSeedAccounts(readNewSeedRows(FILE)).accounts;
const changes = findChartChanges(before, after);
/** The chart as the migrations left it. */
const chart: IChartAccount[] = before.map((account) => ({
  ...account,
  id: account.code,
  parentId: account.parentCode,
  companyId: null,
  companyName: null,
  isStandard: true,
  isActive: true,
}));
const accountOf = (code: string): IChartAccount => {
  const account = chart.find((row) => row.code === code);
  if (!account) throw new Error(code);
  return account;
};
const added = (code: string, over: Partial<IChartAccount> = {}): IChartAccount => ({
  ...accountOf('511'),
  id: code,
  code,
  name: 'Doanh thu thành phẩm nội bộ',
  parentId: '511',
  isStandard: false,
  ...over,
});
const planOf = (rows: readonly IChartAccount[], used: string[] = []) =>
  planAccountChart(rows, changes, new Set(used));

describe('findChartChanges: the two files of the chart (US-13 bước 1b)', () => {
  it('H04 finds four balances and four new accounts', () => {
    expect(changes.balances).toEqual([
      { code: '1381', before: EBalanceNature.Both, after: EBalanceNature.Debit },
      { code: '1383', before: EBalanceNature.Both, after: EBalanceNature.Debit },
      { code: '3381', before: EBalanceNature.Both, after: EBalanceNature.Credit },
      { code: '3387', before: EBalanceNature.Both, after: EBalanceNature.Credit },
    ]);
    expect(changes.accounts.map(({ code, parentCode }) => [code, parentCode])).toEqual([
      ['5112', '511'],
      ['5118', '511'],
      ['215121', '21512'],
      ['215122', '21512'],
    ]);
  });

  it('the files differ in nothing else the chart holds, but the attributes and 4131, 4132', () => {
    const columnsOf = ({ code, name, nameEn, parentCode, level, type, ...rest }: ISeedAccount) => ({
      ...{ code, name, nameEn, parentCode, level, type },
      ...{ isForeignMonetaryItem: rest.isForeignMonetaryItem, postingLocked: rest.postingLocked },
      manualControlLevel: rest.manualControlLevel,
      tracking: ACCOUNT_TRACKING_FIELDS.map((field) => rest[field]),
    });
    const newCodes = new Set(changes.accounts.map(({ code }) => code));

    expect(after.filter(({ code }) => !newCodes.has(code)).map(columnsOf)).toEqual(
      before.filter(({ code }) => !['4131', '4132'].includes(code)).map(columnsOf),
    );
  });
});

describe('planAccountChart (US-13 bước 1b)', () => {
  it('H04, E10 changes four balances, adds four accounts, and says no code is taken', () => {
    const plan = planOf(chart);

    expect(plan.changes.map(({ text }) => text)).toEqual([
      'Tài khoản 1381, Tính chất số dư: Lưỡng tính -> Dư Nợ',
      'Tài khoản 1383, Tính chất số dư: Lưỡng tính -> Dư Nợ',
      'Tài khoản 3381, Tính chất số dư: Lưỡng tính -> Dư Có',
      'Tài khoản 3387, Tính chất số dư: Lưỡng tính -> Dư Có',
      'thêm tài khoản 5112 Doanh thu bán thành phẩm, dưới 511, Dư Có, Nhạy cảm',
      'thêm tài khoản 5118 Doanh thu khác, dưới 511, Dư Có, Nhạy cảm',
      'thêm tài khoản 215121 Nguyên giá, dưới 21512, Dư Nợ, Tự do',
      'thêm tài khoản 215122 Giá trị khấu hao lũy kế, dưới 21512, Dư Có, Tự do',
    ]);
    expect(plan.notes).toEqual([
      'Kiểm trùng số hiệu: 5112, 5118, 215121, 215122 chưa trùng tài khoản nào',
    ]);
    expect([plan.kept, plan.upToDate, plan.missing, plan.blocked]).toEqual([[], [], [], []]);
    expect(plan.changes.map(({ entry }) => entry?.action)).toEqual([
      ...Array.from({ length: 4 }, () => EAuditAction.Update),
      ...Array.from({ length: 4 }, () => EAuditAction.Create),
    ]);
    expect(plan.changes[6]?.entry?.after).toMatchObject({
      code: '215121',
      parentId: '21512',
      level: 4,
      companyId: null,
    });
  });

  it('E11 keeps a balance a user set to something else, and leaves the one that is right', () => {
    const plan = planOf(
      chart.map((account) =>
        ['1381', '3387'].includes(account.code)
          ? { ...account, balanceNature: EBalanceNature.Credit }
          : account,
      ),
    );

    expect(plan.kept).toEqual(['Tài khoản 1381 đã được sửa, đang có Tính chất số dư: Dư Có']);
    expect(plan.upToDate).toEqual(['Tài khoản 3387, Tính chất số dư: Dư Có']);
    expect(plan.changes).toHaveLength(6);
  });

  it('E12 names the accounts users added below, which keep the old balance', () => {
    const child = added('13811', { parentId: '1381', balanceNature: EBalanceNature.Both });
    const plan = planOf([
      ...chart,
      child,
      added('138111', {
        parentId: '13811',
        companyId: 'hl',
        companyName: 'Hoàn Long',
        balanceNature: EBalanceNature.Both,
      }),
      added('13812', { parentId: '1381', balanceNature: EBalanceNature.Debit }),
    ]);

    expect(plan.notes).toContain(
      'Tài khoản con người dùng đã thêm dưới 1381 giữ Tính chất số dư đang có. Ô này không sửa được trên màn hình, cần đổi thì báo đội phát triển: 13811 Lưỡng tính, 138111 (riêng của Hoàn Long) Lưỡng tính',
    );
    expect(plan.changes).toHaveLength(8);
  });

  it('E09 keeps a shared account a user added under the same code, and adds the others', () => {
    const plan = planOf([...chart, added('5112')]);

    expect(plan.kept).toEqual([
      'Tài khoản 5112: đã có tài khoản dùng chung người dùng tự thêm, tên "Doanh thu thành phẩm nội bộ", giữ nguyên mọi ô',
    ]);
    expect(plan.notes).toEqual([
      'Kiểm trùng số hiệu: 5118, 215121, 215122 chưa trùng tài khoản nào',
    ]);
    expect(plan.changes).toHaveLength(7);
    expect(plan.blocked).toEqual([]);
  });

  it('R09, R10 is blocked by an own account under the same code, and still names a shared one', () => {
    const plan = planOf([
      ...chart,
      added('5112'),
      added('215121', { companyId: 'md', companyName: 'Mindra' }),
    ]);

    expect(plan.blocked).toEqual([
      'số hiệu 215121 trùng tài khoản riêng của Mindra, tên "Doanh thu thành phẩm nội bộ". Bước này không ghi gì cho tới khi hết trùng',
    ]);
    expect(plan.kept).toHaveLength(1);
  });

  it('E13 says the entries already posted stay on the parent', () => {
    const plan = planOf(chart, ['21512']);

    expect(plan.notes).toContain(
      'Tài khoản 21512 đã có bút toán: số đã ghi ở lại 21512, bút toán mới phải chọn tài khoản con 215121, 215122',
    );
    expect(plan.changes).toHaveLength(8);
  });

  it('E16 adds nothing under an account out of use, and does the rest', () => {
    const plan = planOf(
      chart.map((account) =>
        account.code === '21512' ? { ...account, isActive: false } : account,
      ),
    );

    expect(plan.pending).toEqual([
      'Không thêm tài khoản 215121: tài khoản cấp trên 21512 đang Ngừng dùng',
      'Không thêm tài khoản 215122: tài khoản cấp trên 21512 đang Ngừng dùng',
    ]);
    expect(plan.changes).toHaveLength(6);
  });

  it('QT-08, QT-81 a new account tracks what its parent tracks now, and is no looser', () => {
    const plan = planOf(
      chart.map((account) =>
        account.code === '21512'
          ? { ...account, requiresProject: true, manualControlLevel: 'BLOCKED' }
          : account,
      ),
    );

    expect(plan.changes.find(({ text }) => text.includes('215121'))?.entry?.after).toMatchObject({
      requiresProject: true,
      manualControlLevel: 'BLOCKED',
    });
  });

  it('E15 finds the four accounts it added, and names what is gone', () => {
    const plan = planOf([
      ...chart
        .filter(({ code }) => code !== '3387')
        .map((account) => ({
          ...account,
          balanceNature:
            changes.balances.find(({ code }) => code === account.code)?.after ??
            account.balanceNature,
        })),
      ...['5112', '5118', '215121', '215122'].map((code) => added(code, { isStandard: true })),
    ]);

    expect(plan.changes).toEqual([]);
    expect(plan.upToDate).toHaveLength(7);
    expect(plan.upToDate).toContain('Tài khoản 5112 đã có trong danh mục nạp sẵn');
    expect(plan.missing).toEqual(['Tài khoản 3387']);
    expect(plan.notes).toEqual([]);
  });

  it('names the parent that is gone', () => {
    const plan = planOf(chart.filter(({ code }) => code !== '511'));

    expect(plan.missing).toEqual(['Tài khoản 511, cấp trên của 5112, 5118']);
    expect(plan.changes).toHaveLength(6);
  });
});
