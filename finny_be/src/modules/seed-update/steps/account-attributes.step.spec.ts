import { EAccountTermSplit } from '@finny/shared';
import { DEFAULT_ATTRIBUTES, SEEDED_ATTRIBUTES } from '../../../testing/report-attributes.fixtures';
import { toSeedAccounts } from '../../accounts/account-seed.rules';
import { readNewSeedRows, readOldSeedRows } from '../seed-files';
import { IAttributedAccount, planAccountAttributes } from './account-attributes.step';

const FILE = 'nap-san-tai-khoan-tt99.csv';
const wanted = toSeedAccounts(readNewSeedRows(FILE)).accounts;
/** The chart as the migrations left it: the 195 accounts, every attribute at its default. */
const chart: IAttributedAccount[] = toSeedAccounts(readOldSeedRows(FILE)).accounts.map(
  ({ code, parentCode }) => ({
    id: code,
    code,
    parentId: parentCode,
    companyId: null,
    companyName: null,
    ...DEFAULT_ATTRIBUTES,
  }),
);
const child = (
  code: string,
  parentId: string,
  over: Partial<IAttributedAccount> = {},
): IAttributedAccount => ({
  id: code,
  code,
  parentId,
  companyId: null,
  companyName: null,
  ...DEFAULT_ATTRIBUTES,
  ...over,
});
const withAttributes = (over: Partial<Record<string, object>>): IAttributedAccount[] =>
  chart.map((account) => ({ ...account, ...over[account.code] }));

describe('planAccountAttributes (US-13 bước 1a)', () => {
  it('H02 changes the 33 accounts of the file to its values, and says nothing of the others', () => {
    const { changes, kept, upToDate, missing } = planAccountAttributes(chart, wanted);

    expect(changes).toHaveLength(33);
    expect(Object.fromEntries(changes.map(({ entry }) => [entry?.objectId, entry?.after]))).toEqual(
      SEEDED_ATTRIBUTES,
    );
    expect(changes.every(({ entry }) => entry?.before)).toBe(true);
    expect(changes.map(({ text }) => text)).toEqual(
      expect.arrayContaining([
        'Tài khoản 1281, Kỳ hạn: Không tách -> Tách, có Tương đương tiền; Nguồn ngày đến hạn: trống -> Danh sách tiền gửi có kỳ hạn',
        'Tài khoản 333, Lấy số từng tài khoản chi tiết: Không -> Có',
      ]),
    );
    expect([kept, upToDate, missing]).toEqual([[], [], []]);
  });

  it('E02 a child a user added follows the account above it, at any depth', () => {
    const own = { companyId: 'hl', companyName: 'Hoàn Long' };
    const { changes } = planAccountAttributes(
      [
        child('138811', '13881', own),
        child('13881', '1388', own),
        child('1311', '131'),
        child('64211', '6421'),
        ...chart,
      ],
      wanted,
    );
    const added = changes.filter(({ entry }) =>
      ['1311', '13881', '138811', '64211'].includes(entry?.objectId ?? ''),
    );

    expect(added.map(({ entry }) => [entry?.objectId, entry?.companyId, entry?.after])).toEqual([
      ['1311', null, SEEDED_ATTRIBUTES['131']],
      ['13881', 'hl', SEEDED_ATTRIBUTES['1388']],
      ['138811', 'hl', SEEDED_ATTRIBUTES['1388']],
    ]);
    expect(changes.map(({ text }) => text)).toContainEqual(
      expect.stringMatching(/^Tài khoản 13881 \(riêng của Hoàn Long\), Kỳ hạn: /),
    );
    expect(changes).toHaveLength(36);
  });

  it('E04 keeps an account set to neither value, and its children follow what it holds', () => {
    const odd = { termSplit: EAccountTermSplit.SplitWithCashEquivalent };
    const { changes, kept } = planAccountAttributes(
      [...withAttributes({ '1282': odd }), child('12821', '1282')],
      wanted,
    );

    expect(kept).toEqual([
      'Tài khoản 1282 đã được sửa, đang có Kỳ hạn: Tách, có Tương đương tiền; Lấy số từng tài khoản chi tiết: Không; Nguồn ngày đến hạn: trống',
    ]);
    expect(changes).toHaveLength(33);
    expect(changes.find(({ entry }) => entry?.objectId === '12821')?.entry?.after).toEqual({
      ...DEFAULT_ATTRIBUTES,
      ...odd,
    });
  });

  it('E05 finds nothing to change the second time, and does not list the children', () => {
    const { changes, upToDate } = planAccountAttributes(
      [...withAttributes(SEEDED_ATTRIBUTES), child('1311', '131', SEEDED_ATTRIBUTES['131'])],
      wanted,
    );

    expect(changes).toEqual([]);
    expect(upToDate).toHaveLength(33);
  });

  it('names an account of the file that is gone', () => {
    const { missing, changes } = planAccountAttributes(
      chart.filter(({ code }) => code !== '344'),
      wanted,
    );

    expect(missing).toEqual(['Tài khoản 344']);
    expect(changes).toHaveLength(32);
  });
});
