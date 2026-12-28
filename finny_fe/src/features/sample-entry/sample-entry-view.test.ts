import { ECatalogStatus, ECatalogStatusFilter, EEntryAmountMethod } from '@finny/shared';

import { makeSampleEntry } from '@/test-utils';

import {
  composeChoices,
  composeNextLineNo,
  composeRefText,
  getLineAccountRefs,
  getRowAfterRemoval,
  getSampleEntryActions,
  getSampleEntryDeleteRefusal,
  getSampleEntryPage,
  getStatusFilterAfter,
  isSampleEntryCodeLocked,
  resolveSampleEntryPage,
  sortSampleEntries,
  toSampleEntryFormValues,
  toSampleEntryInput,
} from './sample-entry-view';

const { Active, Inactive } = ECatalogStatus;

const entries = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    makeSampleEntry({ id: `se-${index}`, code: `NV${String(index + 1).padStart(3, '0')}` }),
  );

describe('isSampleEntryCodeLocked (issue #59)', () => {
  it('H24, E31 locks the code of a preloaded or a used entry only', () => {
    const entry = makeSampleEntry({ isSeeded: false, isUsed: false });
    expect([
      isSampleEntryCodeLocked({ ...entry, isSeeded: true }),
      isSampleEntryCodeLocked({ ...entry, isUsed: true }),
      isSampleEntryCodeLocked(entry),
    ]).toEqual([true, true, false]);
  });
});

describe('sortSampleEntries (FIN-02 mục 2.3 dòng 7, E13)', () => {
  const a = makeSampleEntry({ id: 'a', code: 'NV002', name: 'Bán hàng' });
  const b = makeSampleEntry({ id: 'b', code: 'NV010', name: 'An toàn', status: Inactive });

  it('sorts by code by default, numbers in order', () => {
    expect(sortSampleEntries([b, a], 'code', 'asc').map(({ id }) => id)).toEqual(['a', 'b']);
  });

  it('sorts by the column pressed, and the other way the second time', () => {
    expect(sortSampleEntries([a, b], 'name', 'asc').map(({ id }) => id)).toEqual(['b', 'a']);
    expect(sortSampleEntries([a, b], 'name', 'desc').map(({ id }) => id)).toEqual(['a', 'b']);
    expect(sortSampleEntries([a, b], 'lineCount', 'asc').map(({ id }) => id)).toEqual(['a', 'b']);
  });
});

describe('getSampleEntryPage, resolveSampleEntryPage (E12)', () => {
  it('shows 50 rows a page', () => {
    const rows = entries(59);
    expect(getSampleEntryPage(rows, 1)).toHaveLength(50);
    expect(getSampleEntryPage(rows, 2)).toHaveLength(9);
  });

  it('opens the page of the selected row when no page is asked, else the page asked', () => {
    const rows = entries(59);
    expect(resolveSampleEntryPage(null, rows, 'se-55')).toBe(2);
    expect(resolveSampleEntryPage(null, rows, null)).toBe(1);
    expect(resolveSampleEntryPage(9, rows, null)).toBe(2);
  });
});

describe('getStatusFilterAfter (QT-93 a, H06, H07, E14)', () => {
  it('moves the status filter to the new status when the row would leave the list', () => {
    expect(getStatusFilterAfter(ECatalogStatusFilter.Active, Inactive)).toBe(Inactive);
    expect(getStatusFilterAfter(ECatalogStatusFilter.Inactive, Active)).toBe(Active);
  });

  it('keeps "Tất cả"', () => {
    expect(getStatusFilterAfter(ECatalogStatusFilter.All, Inactive)).toBe(ECatalogStatusFilter.All);
  });
});

describe('composeNextLineNo (4.11 bước 3, E05)', () => {
  it('numbers a new line after the largest', () => {
    expect(composeNextLineNo([])).toBe(1);
    expect(composeNextLineNo([1, 5])).toBe(6);
  });

  it('US-22 E09 counts only whole numbers from 1', () => {
    expect(composeNextLineNo([1, Number.NaN])).toBe(2);
    expect(composeNextLineNo([1.5])).toBe(1);
    expect(composeNextLineNo([2, 7.5, -3])).toBe(3);
  });
});

describe('toSampleEntryFormValues, toSampleEntryInput', () => {
  it('fills the form from an entry and sends blanks as null', () => {
    const entry = makeSampleEntry({ keywords: null });
    const values = toSampleEntryFormValues(entry);

    expect(values).toMatchObject({ code: 'NV060', voucherTypeId: 'vt-pc', expenseItemId: '' });
    expect(values.keywords).toBe('');
    expect(toSampleEntryInput({ ...values, description: '  ' })).toMatchObject({
      voucherTypeId: 'vt-pc',
      expenseItemId: null,
      description: null,
      keywords: null,
    });
  });

  it('H21, E04 keeps the numbers of the lines; an empty amount method is sent as none', () => {
    const values = toSampleEntryFormValues(makeSampleEntry());
    const [first] = values.lines;
    const input = toSampleEntryInput({
      ...values,
      lines: first ? [{ ...first, lineNo: 3, amountMethod: '', debitAccountId: '' }] : [],
    });

    expect(input.lines).toEqual([
      {
        lineNo: 3,
        debitAccountId: null,
        creditAccountId: 'acc-1111',
        amountMethod: null,
        description: null,
      },
    ]);
    expect(values.lines[0]?.amountMethod).toBe(EEntryAmountMethod.GoodsAmount);
  });

  it('shows "Tự nhập" as the empty choice of the amount method', () => {
    const [line] = makeSampleEntry().lines;
    const entry = makeSampleEntry({
      lines: line ? [{ ...line, amountMethod: EEntryAmountMethod.Manual }] : [],
    });

    expect(toSampleEntryFormValues(entry).lines[0]?.amountMethod).toBe('');
  });
});

describe('composeChoices (QT-04, QT-02 b)', () => {
  const ref = (id: string, code: string) => ({ id, code, name: code });

  it('offers the rows in use by code, and keeps what the entry already holds', () => {
    const rows = [
      { ...ref('b', '6427'), isChoice: true },
      { ...ref('a', '1111'), isChoice: true },
      { ...ref('c', '3311'), isChoice: false },
      { ...ref('d', '1331'), isChoice: false },
    ];

    expect(composeChoices(rows, [ref('d', '1331')]).map(({ code }) => code)).toEqual([
      '1111',
      '1331',
      '6427',
    ]);
  });
});

describe('getLineAccountRefs', () => {
  it('lists every account the lines hold, once', () => {
    expect(getLineAccountRefs(makeSampleEntry()).map(({ code }) => code)).toEqual([
      '6427',
      '1111',
      '1331',
    ]);
  });
});

describe('getSampleEntryActions (4.11 điều kiện kích hoạt)', () => {
  it('offers each button with its cell: Sửa, then Ngừng dùng or Dùng lại, then Xóa', () => {
    const all = { canUpdate: true, canDelete: true };
    expect(getSampleEntryActions(makeSampleEntry(), all)).toEqual(['edit', 'deactivate', 'delete']);
    expect(getSampleEntryActions(makeSampleEntry({ status: Inactive }), all)).toEqual([
      'edit',
      'reactivate',
      'delete',
    ]);
    expect(
      getSampleEntryActions(makeSampleEntry(), { canUpdate: false, canDelete: false }),
    ).toEqual([]);
  });
});

describe('getSampleEntryDeleteRefusal (Xóa 2a, 2b before the question)', () => {
  it('refuses a preloaded entry, then a used one', () => {
    expect(getSampleEntryDeleteRefusal(makeSampleEntry({ isSeeded: true, isUsed: true }))).toBe(
      'SAMPLE_ENTRY_SEEDED',
    );
    expect(getSampleEntryDeleteRefusal(makeSampleEntry({ isUsed: true }))).toBe(
      'SAMPLE_ENTRY_IN_USE',
    );
    expect(getSampleEntryDeleteRefusal(makeSampleEntry())).toBeNull();
  });
});

describe('getRowAfterRemoval (QT-93 b)', () => {
  it('selects the row above a deleted one, or the one below, or none', () => {
    const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(getRowAfterRemoval(rows, 'b')).toBe('a');
    expect(getRowAfterRemoval(rows, 'a')).toBe('b');
    expect(getRowAfterRemoval([{ id: 'a' }], 'a')).toBeNull();
  });
});

describe('composeRefText', () => {
  it('names a row by code then name, and nothing for none', () => {
    expect(composeRefText({ id: 'a', code: '6427', name: 'Chi phí' })).toBe('6427 Chi phí');
    expect(composeRefText(null)).toBe('');
  });
});
