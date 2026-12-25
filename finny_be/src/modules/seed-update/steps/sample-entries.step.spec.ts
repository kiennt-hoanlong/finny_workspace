import { EAuditAction } from '@finny/shared';
import { toSeedAccounts } from '../../accounts/account-seed.rules';
import {
  ISeedSampleEntryLine,
  toSeedSampleEntryLines,
} from '../../sample-entries/sample-entry-seed.rules';
import { TSampleEntryRow } from '../../sample-entries/sample-entry.view';
import { readNewSeedRows, readOldSeedRows } from '../seed-files';
import { ISeedTargetAccount } from '../seed-target-accounts';
import { findSampleLineChanges, planSampleEntries } from './sample-entries.step';

const FILE = 'nap-san-nghiep-vu-mau.csv';
const before = toSeedSampleEntryLines(readOldSeedRows(FILE));
const after = toSeedSampleEntryLines(readNewSeedRows(FILE));
const changes = findSampleLineChanges(before, after);

const refOf = (code: string) => ({ id: code, code, name: code });
const lineOf = ({ lineNo, debitCode, creditCode, description }: ISeedSampleEntryLine) => ({
  lineNo,
  debitAccountId: debitCode,
  creditAccountId: creditCode,
  debitAccount: refOf(debitCode),
  creditAccount: refOf(creditCode),
  amountMethod: null,
  description,
});
/** The seeded entries, some of their lines as `edit` leaves them; `null`: deleted. */
const entriesWith = (
  edits: Record<string, Partial<ISeedSampleEntryLine> | null> = {},
): TSampleEntryRow[] =>
  [...new Set(before.map(({ code }) => code))].map((code) => ({
    id: `id-${code}`,
    code,
    name: `Nghiệp vụ ${code}`,
    voucherTypeId: null,
    expenseItemId: null,
    description: null,
    keywords: null,
    isSeeded: true,
    status: 'ACTIVE' as const,
    updatedAt: new Date(0),
    voucherType: null,
    expenseItem: null,
    lines: before
      .filter((line) => line.code === code && edits[`${code}.${line.lineNo}`] !== null)
      .map((line) => lineOf({ ...line, ...edits[`${code}.${line.lineNo}`] })),
    _count: { journalEntries: 0, cashFlowMappings: 0 },
  }));
const TARGETS: ISeedTargetAccount[] = ['1111', '1121', '3341'].map((code) => ({
  id: code,
  code,
  problem: null,
}));
const planOf = (edits: Parameters<typeof entriesWith>[0] = {}, accounts = TARGETS) =>
  planSampleEntries(entriesWith(edits), accounts, changes);

describe('findSampleLineChanges: the two files of the sample entries (US-13 bước 3)', () => {
  it('H12 finds 29 lines of 24 entries, 32 account cells and one description', () => {
    expect(before).toHaveLength(87);
    expect(after).toHaveLength(87);
    expect(changes).toHaveLength(29);
    expect(new Set(changes.map(({ code }) => code)).size).toBe(24);
    const cells = changes.flatMap(({ before: was, after: now }) =>
      Object.keys(now).map((name) => [name, was[name], now[name]]),
    );
    const accountCells = cells.filter(([name]) => name !== 'description');
    expect(accountCells).toHaveLength(32);
    expect(new Set(accountCells.map(([, was, now]) => `${was} -> ${now}`))).toEqual(
      new Set(['111 -> 1111', '112 -> 1121', '334 -> 3341']),
    );
    expect(cells.filter(([name]) => name === 'description')).toEqual([
      ['description', null, 'Khi nhận lại ít hơn vốn góp thì ghi số tiền thực nhận'],
    ]);
  });
});

it('H13 every line of the new file is at an account entries are posted to (QT-07)', () => {
  const chart = toSeedAccounts(readNewSeedRows('nap-san-tai-khoan-tt99.csv')).accounts;
  const parents = new Set(chart.map(({ parentCode }) => parentCode));

  expect(
    after.filter(({ debitCode, creditCode }) => parents.has(debitCode) || parents.has(creditCode)),
  ).toEqual([]);
});

describe('planSampleEntries (US-13 bước 3)', () => {
  it('H12 changes 29 lines, with one line of the log an entry', () => {
    const plan = planOf();

    expect(plan.changes).toHaveLength(29);
    expect(plan.changes.map(({ text }) => text)).toEqual(
      expect.arrayContaining([
        'Nghiệp vụ mẫu NV005 dòng 1, Tài khoản Nợ: 334 -> 3341; Tài khoản Có: 112 -> 1121',
        'Nghiệp vụ mẫu NV051 dòng 1, Tài khoản Nợ: 112 -> 1121; Diễn giải: trống -> Khi nhận lại ít hơn vốn góp thì ghi số tiền thực nhận',
      ]),
    );
    const entries = plan.changes.flatMap(({ entry }) => entry ?? []);
    expect(entries).toHaveLength(24);
    expect(entries.every(({ action }) => action === EAuditAction.Update)).toBe(true);
    const insurance = entries.find(({ objectId }) => objectId === 'id-NV006');
    expect(insurance?.before).toMatchObject({
      code: 'NV006',
      lines: [1, 2, 3].map((lineNo) => ({ lineNo, creditAccountId: '112' })),
    });
    expect(insurance?.after).toMatchObject({
      code: 'NV006',
      lines: [1, 2, 3].map((lineNo) => ({ lineNo, creditAccountId: '1121' })),
    });
  });

  it('E30 keeps a line half edited whole', () => {
    const plan = planOf({ 'NV005.1': { creditCode: '1121' } });

    expect(plan.kept).toEqual([
      'Nghiệp vụ mẫu NV005 dòng 1 đã được sửa, đang có Tài khoản Nợ: 334; Tài khoản Có: 1121',
    ]);
    expect(plan.changes).toHaveLength(28);
  });

  it('E31 keeps a line a user edited, and changes one whose other cell they edited', () => {
    const plan = planOf({ 'NV001.1': { creditCode: '3348' }, 'NV003.1': { creditCode: '3382' } });

    expect(plan.kept).toEqual([expect.stringMatching(/^Nghiệp vụ mẫu NV001 dòng 1 .*3348$/)]);
    expect(plan.changes).toHaveLength(28);
  });

  it('E32 keeps a description a user wrote with the account beside it', () => {
    const plan = planOf({ 'NV051.1': { description: 'Của Kế toán trưởng' } });

    expect(plan.kept).toEqual([
      'Nghiệp vụ mẫu NV051 dòng 1 đã được sửa, đang có Tài khoản Nợ: 112; Diễn giải: Của Kế toán trưởng',
    ]);
    // The line the entry is logged with is then its second.
    const second = plan.changes.find(({ text }) => text.includes('NV051 dòng 2'));
    expect(second?.entry?.after).toMatchObject({
      lines: ['112', '1121', '635'].map((debitAccountId) => ({ debitAccountId })),
    });
  });

  it('E33 names a line that is gone, and an entry that is', () => {
    const plan = planOf({ 'NV006.3': null });
    const without = planSampleEntries(
      entriesWith().filter(({ code }) => code !== 'NV042'),
      TARGETS,
      changes,
    );

    expect(plan.missing).toEqual(['Nghiệp vụ mẫu NV006 dòng 3']);
    expect(plan.changes).toHaveLength(28);
    expect(without.missing).toEqual(['Nghiệp vụ mẫu NV042 dòng 1']);
  });

  it('R17 changes no line to an account out of use, or gone, and says which', () => {
    const plan = planOf(
      {},
      TARGETS.map((account) => ({
        ...account,
        problem: account.code === '1121' ? 'đang Ngừng dùng' : null,
      })),
    );
    const gone = planOf(
      {},
      TARGETS.filter(({ code }) => code !== '3341'),
    );

    expect(plan.pending).toContain(
      'Nghiệp vụ mẫu NV005 dòng 1 không đổi: tài khoản 1121 đang Ngừng dùng',
    );
    expect(plan.changes.every(({ text }) => !text.includes('1121'))).toBe(true);
    expect(plan.changes.length + plan.pending.length).toBe(29);
    expect(gone.pending).toContain(
      'Nghiệp vụ mẫu NV001 dòng 1 không đổi: không có tài khoản dùng chung 3341',
    );
  });

  it('E34 finds nothing to change the second time', () => {
    const edits = Object.fromEntries(
      changes.map(({ code, lineNo, after: now }) => [`${code}.${lineNo}`, now]),
    );

    expect(planOf(edits)).toMatchObject({ changes: [], kept: [], pending: [] });
    expect(planOf(edits).upToDate).toHaveLength(29);
  });
});
