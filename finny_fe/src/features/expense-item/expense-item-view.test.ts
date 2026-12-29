import {
  EExpenseItemMissing,
  EExpenseItemStatus,
  EExpenseNature,
  PROJECT_COST_ITEM_CODE,
} from '@finny/shared';
import { describe, expect, it } from 'vitest';

import {
  composeExpensePlace,
  composeExpenseTree,
  DEFAULT_EXPENSE_FILTER,
  getExpenseTreeLines,
  getItemActions,
  getNamedActions,
  getParentChoices,
  getSharedAccountChoices,
  getSuggestedCostAccount,
  isProjectCostItem,
  needsRequiredDocument,
  pickChoice,
  splitRefusal,
} from './expense-item-view';

import type { IExpenseItem } from '@finny/shared';

const { Active, Inactive, NotActivated } = EExpenseItemStatus;

const row = (overrides: Partial<IExpenseItem>): IExpenseItem => ({
  id: overrides.code ?? 'id',
  code: 'X',
  name: 'X',
  parentId: null,
  level: 1,
  nature: EExpenseNature.Admin,
  costElement: null,
  suggestedAccount: null,
  isDeductible: true,
  isSystem: false,
  legalBasis: null,
  deductionCondition: null,
  status: Active,
  isUsed: false,
  missing: [],
  documents: [],
  updatedAt: '2027-01-05T02:00:00.000Z',
  ...overrides,
});

const ROWS: IExpenseItem[] = [
  row({ code: 'VP', name: 'Văn phòng' }),
  row({ code: 'VP-THUE', name: 'Thuê văn phòng', parentId: 'VP', level: 2 }),
  row({ code: 'VP-DIEN', name: 'Điện nước', parentId: 'VP', level: 2, status: NotActivated }),
  row({ code: 'VP-CU', name: 'Cũ', parentId: 'VP', level: 2, status: Inactive }),
  row({ code: 'CP', name: 'Chi phí dự án', nature: EExpenseNature.DirectService, isSystem: true }),
  row({
    code: PROJECT_COST_ITEM_CODE,
    name: 'Chi phí cho dự án',
    parentId: 'CP',
    level: 2,
    nature: EExpenseNature.DirectService,
    isSystem: true,
  }),
  row({
    code: 'KD',
    name: 'Kinh doanh',
    nature: EExpenseNature.Selling,
    isDeductible: false,
  }),
];

const codes = (filter = DEFAULT_EXPENSE_FILTER) =>
  composeExpenseTree(ROWS, filter).map(({ item }) => item.code);

describe('composeExpenseTree (4.8 bước 1)', () => {
  it('H01 puts groups by code with their items under them, without stopped items', () => {
    expect(codes()).toEqual(['CP', 'CP-DUAN', 'KD', 'VP', 'VP-DIEN', 'VP-THUE']);
  });

  it('H38 keeps the group CP first, the other groups by code', () => {
    const rows = [row({ code: 'AA' }), row({ code: 'BB', parentId: 'AA', level: 2 }), ...ROWS];

    const tree = composeExpenseTree(rows, DEFAULT_EXPENSE_FILTER);

    expect(tree.map(({ item }) => item.code)).toEqual([
      ...['CP', 'CP-DUAN', 'AA', 'BB', 'KD', 'VP', 'VP-DIEN', 'VP-THUE'],
    ]);
  });

  it('E12 shows stopped items only when the status filter asks for them, with their group', () => {
    expect(codes({ ...DEFAULT_EXPENSE_FILTER, status: Inactive })).toEqual(['VP', 'VP-CU']);
  });

  it('H18 finds by name without marks, keeping the group above', () => {
    expect(codes({ ...DEFAULT_EXPENSE_FILTER, search: 'thue van' })).toEqual(['VP', 'VP-THUE']);
  });

  it('finds by code', () => {
    expect(codes({ ...DEFAULT_EXPENSE_FILTER, search: 'vp-dien' })).toEqual(['VP', 'VP-DIEN']);
  });

  it('a group that matches shows alone', () => {
    expect(codes({ ...DEFAULT_EXPENSE_FILTER, search: 'kinh doanh' })).toEqual(['KD']);
  });

  it('E13 combines the nature and the deductible filters', () => {
    expect(
      codes({ ...DEFAULT_EXPENSE_FILTER, nature: EExpenseNature.Selling, deductible: 'no' }),
    ).toEqual(['KD']);
  });

  it('E14 is empty when nothing matches', () => {
    expect(codes({ ...DEFAULT_EXPENSE_FILTER, search: 'khongcoma' })).toEqual([]);
  });

  it('E15 lists items not yet activated', () => {
    expect(codes({ ...DEFAULT_EXPENSE_FILTER, status: NotActivated })).toEqual(['VP', 'VP-DIEN']);
  });

  it('marks the rows that only show as the group of a match', () => {
    const tree = composeExpenseTree(ROWS, { ...DEFAULT_EXPENSE_FILTER, status: Inactive });
    expect(tree.map(({ isContext }) => isContext)).toEqual([true, false]);
  });
});

describe('helpers', () => {
  it('H04 suggests 621, 622 or 627 from the cost element', () => {
    expect(getSuggestedCostAccount('DIRECT_LABOR')).toBe('622');
  });

  it('H01 knows the fixed item', () => {
    expect(isProjectCostItem(row({ code: PROJECT_COST_ITEM_CODE, isSystem: true }))).toBe(true);
    expect(isProjectCostItem(row({ code: PROJECT_COST_ITEM_CODE }))).toBe(false);
  });

  it('keeps the missing parts in the order the backend sends', () => {
    expect(
      row({ missing: [EExpenseItemMissing.LegalBasis, EExpenseItemMissing.RequiredDocument] })
        .missing,
    ).toHaveLength(2);
  });
});

describe('choices of the form', () => {
  it('R20 offers only shared accounts, by code (QT-04)', () => {
    const accounts = [
      { id: 'b', code: '6427', name: 'Dịch vụ mua ngoài', isOwn: false, status: 'ACTIVE' as const },
      { id: 'c', code: '64278', name: 'Riêng Mindra', isOwn: true, status: 'ACTIVE' as const },
      { id: 'a', code: '154', name: 'Chi phí dở dang', isOwn: false, status: 'ACTIVE' as const },
    ];
    expect(getSharedAccountChoices(accounts).map(({ code }) => code)).toEqual(['154', '6427']);
  });

  it('R14, R15 offers groups only, not stopped ones, nor the item itself', () => {
    expect(getParentChoices(ROWS, 'KD').map(({ code }) => code)).toEqual(['CP', 'VP']);
    expect(
      getParentChoices([...ROWS, row({ code: 'CU', status: Inactive })], null).map(
        ({ code }) => code,
      ),
    ).toEqual(['CP', 'KD', 'VP']);
  });
});

describe('pickChoice', () => {
  it('keeps a known value and falls back on any other', () => {
    expect(pickChoice(['all', 'yes', 'no'], 'no', 'all')).toBe('no');
    expect(pickChoice(['all', 'yes', 'no'], 'maybe', 'all')).toBe('all');
  });
});

describe('review round 1', () => {
  it('C3 offers active shared accounts only, and keeps the one the item already has', () => {
    const accounts = [
      { id: 'a', code: '6427', name: 'Dịch vụ', isOwn: false, status: 'ACTIVE' as const },
      { id: 'b', code: '6428', name: 'Ngừng', isOwn: false, status: 'INACTIVE' as const },
    ];
    expect(getSharedAccountChoices(accounts).map(({ code }) => code)).toEqual(['6427']);
    expect(
      getSharedAccountChoices(accounts, { id: 'c', code: '6421', name: 'Cũ' }).map(
        ({ code }) => code,
      ),
    ).toEqual(['6421', '6427']);
  });

  it('M2 keeps the stopped group the item is in among the choices', () => {
    const stopped = row({ code: 'CU', status: Inactive });
    expect(getParentChoices([...ROWS, stopped], null, 'CU').map(({ code }) => code)).toEqual([
      'CP',
      'CU',
      'KD',
      'VP',
    ]);
  });
});

describe('the actions of a row (4.8, 4.9)', () => {
  const ALL = { canCreate: true, canUpdate: true, canDelete: true, canExport: true };

  it.each([
    [row({ status: NotActivated }), ['edit', 'activate', 'delete']],
    [row({ status: Active }), ['edit', 'deactivate', 'delete']],
    [row({ status: Inactive }), ['edit', 'reactivate', 'delete']],
    [row({ isSystem: true, code: 'NS' }), ['edit', 'deactivate']],
    [row({ isSystem: true, code: PROJECT_COST_ITEM_CODE }), []],
  ])('gives each status its actions', (item, expected) => {
    expect(getItemActions(item, ALL)).toEqual(expected);
  });

  it('gives only its own cell to whoever holds Xóa alone', () => {
    expect(getItemActions(row({}), { ...ALL, canUpdate: false })).toEqual(['deactivate', 'delete']);
  });

  it('names only "Dùng lại" on a stopped item', () => {
    const item = row({ status: Inactive });
    expect(getNamedActions(item, getItemActions(item, ALL))).toEqual(['reactivate']);
  });
});

describe('getExpenseTreeLines', () => {
  it('leaves out the items of a closed group', () => {
    const rows = composeExpenseTree(ROWS, DEFAULT_EXPENSE_FILTER);
    const lines = getExpenseTreeLines(rows, new Set(['VP']));

    expect(lines.some(({ item }) => item.parentId === 'VP')).toBe(false);
    expect(lines.find(({ item }) => item.code === 'VP')?.kind).toBe('collapsed');
  });
});

describe('splitRefusal', () => {
  it('takes the first sentence as the title', () => {
    expect(splitRefusal('Nhóm A.B chưa Đang dùng. Hãy kích hoạt nhóm cha trước')).toEqual({
      title: 'Nhóm A.B chưa Đang dùng',
      description: 'Hãy kích hoạt nhóm cha trước',
    });
  });
});

describe('composeExpensePlace (QT-93 a, b)', () => {
  const itemOf = (code: string, overrides: Partial<IExpenseItem> = {}): IExpenseItem => ({
    ...(ROWS.find((item) => item.code === code) as IExpenseItem),
    ...overrides,
  });
  const place = (
    kind: 'saved' | 'status' | 'deleted',
    item: IExpenseItem,
    filter: Partial<typeof DEFAULT_EXPENSE_FILTER> = {},
    items = ROWS,
  ) => composeExpensePlace(items, { ...DEFAULT_EXPENSE_FILTER, ...filter }, { kind, item });

  it('E45 a deleted group before CP by code selects the group below it, not CP', () => {
    expect(place('deleted', row({ code: 'AA' })).selected).toBe('KD');
  });

  it('H12 a stopped item moves the status filter to Ngừng dùng', () => {
    expect(place('status', itemOf('VP-THUE', { status: Inactive }))).toEqual({
      status: Inactive,
      selected: 'VP-THUE',
    });
  });

  it('E27 an activated item moves the filter from Chưa kích hoạt to Đang dùng', () => {
    expect(
      place('status', itemOf('VP-DIEN', { status: Active }), { status: NotActivated }),
    ).toEqual({ status: Active, selected: 'VP-DIEN' });
  });

  it('E16 keeps the filter while the row still matches it', () => {
    expect(place('status', itemOf('VP-DIEN', { status: Active })).status).toBe('all');
  });

  it('a saved row keeps the filter', () => {
    expect(place('saved', itemOf('VP-THUE'), { status: Active })).toEqual({
      status: Active,
      selected: 'VP-THUE',
    });
  });

  it('V18 a stopped item saved from its own page moves the filter to Ngừng dùng', () => {
    expect(place('saved', itemOf('VP-CU'))).toEqual({ status: Inactive, selected: 'VP-CU' });
  });

  it('a group shown for the stopped item under it keeps the filter Ngừng dùng', () => {
    expect(place('saved', itemOf('VP', { name: 'Văn phòng mới' }), { status: Inactive })).toEqual({
      status: Inactive,
      selected: 'VP',
    });
  });

  it('H14 a deleted item selects its group', () => {
    expect(place('deleted', itemOf('VP-THUE')).selected).toBe('VP');
  });

  it('H27 a deleted group selects the row below it', () => {
    const items = [...ROWS, row({ code: 'KHO' })];
    expect(place('deleted', itemOf('KHO', { id: 'KHO', code: 'KHO' }), {}, items).selected).toBe(
      'VP',
    );
  });

  it('E28 the last group deleted selects nothing', () => {
    const items = [...ROWS, row({ code: 'XE' })];
    expect(place('deleted', row({ code: 'XE' }), {}, items).selected).toBeNull();
  });

  it('a group the filter no longer shows gives way to the row below', () => {
    const items = [...ROWS, row({ code: 'XE', status: Inactive })];
    expect(place('deleted', itemOf('VP-CU'), { status: Inactive }, items).selected).toBe('XE');
  });
});

describe('needsRequiredDocument (QT-41 b, d)', () => {
  it.each([
    ['a group', { level: 1 }, false],
    ['a deductible item', { level: 2 }, true],
    ['an item not deductible', { level: 2, isDeductible: false }, false],
    ['an item Finny loads', { level: 2, isSystem: true }, false],
  ])('%s: %o gives %s', (_name, overrides, expected) => {
    expect(needsRequiredDocument(row(overrides))).toBe(expected);
  });
});
