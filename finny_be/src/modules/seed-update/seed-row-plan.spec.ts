import { EAuditAction } from '@finny/shared';
import { composeAccountEntry } from '../accounts/account-audit';
import { mergePlans, planSeedRow } from './seed-row-plan';
import { EMPTY_PLAN } from './seed-update-step';

const ENTRY = composeAccountEntry(EAuditAction.Update, { id: 'a', companyId: null }, null, null);
const write = () => Promise.resolve();
const rowOf = (current: { name: string; note: string | null }) =>
  planSeedRow({
    text: 'Dòng 1',
    formats: {
      name: { label: 'Tên', toText: (value) => value },
      note: { label: 'Ghi chú', toText: (value) => value ?? 'trống' },
    },
    current,
    before: { name: 'cũ', note: null },
    after: { name: 'mới', note: null },
    write,
    entry: ENTRY,
  });

describe('planSeedRow', () => {
  it('changes a row still as it was seeded, naming the cells that change', () => {
    expect(rowOf({ name: 'cũ', note: null })).toEqual({
      ...EMPTY_PLAN,
      changes: [{ text: 'Dòng 1, Tên: cũ -> mới', write, entry: ENTRY }],
    });
  });

  it('leaves a row that is right already', () => {
    expect(rowOf({ name: 'mới', note: null })).toEqual({
      ...EMPTY_PLAN,
      upToDate: ['Dòng 1, Tên: mới; Ghi chú: trống'],
    });
  });

  it('keeps a row a user changed, with what it holds', () => {
    expect(rowOf({ name: 'mới', note: 'của tôi' })).toEqual({
      ...EMPTY_PLAN,
      kept: ['Dòng 1 đã được sửa, đang có Tên: mới; Ghi chú: của tôi'],
    });
  });
});

describe('mergePlans', () => {
  it('keeps the rows of each plan in order', () => {
    const one = { ...EMPTY_PLAN, kept: ['a'], notes: ['n'] };
    const two = { ...EMPTY_PLAN, kept: ['b'], blocked: ['c'] };

    expect(mergePlans([one, two])).toEqual({
      ...EMPTY_PLAN,
      kept: ['a', 'b'],
      notes: ['n'],
      blocked: ['c'],
    });
  });
});
