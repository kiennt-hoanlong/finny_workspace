import { ECatalogStatus, EExpenseItemStatus, EProjectStatus } from '@finny/shared';

import { makeCostType, makeProject, makeSubItem } from '@/test-utils';

import {
  canAddSubItem,
  filterProjects,
  getCustomerChoices,
  getProjectActions,
  getProjectPage,
  getRowAfterRemoval,
  getStatusFilterAfter,
  getSubItemActions,
  isCostTypeStopped,
  resolveProjectPage,
  sortProjects,
  withKept,
} from './project-view';

const ALL = { canCreate: true, canUpdate: true, canDelete: true };
const A = makeProject({ id: 'a', code: 'DA-A', name: 'Cổng thanh toán', startDate: '2027-01-04' });
const B = makeProject({
  id: 'b',
  code: 'DA-B',
  name: 'Kho dữ liệu',
  customer: null,
  startDate: '2027-03-01',
});
const C = makeProject({
  id: 'c',
  code: 'DA-C',
  name: 'Ứng dụng',
  status: EProjectStatus.Closed,
  startDate: null,
});

describe('filterProjects (UC 4.15 bước 1)', () => {
  it('keeps the projects in progress by default', () => {
    expect(
      filterProjects([A, B, C], { search: '', status: 'IN_PROGRESS', customer: 'all' }),
    ).toEqual([A, B]);
  });

  it('filters by status, customer, and code or name without diacritics', () => {
    expect(filterProjects([A, B, C], { search: '', status: 'all', customer: 'all' })).toHaveLength(
      3,
    );
    expect(filterProjects([A, B, C], { search: '', status: 'CLOSED', customer: 'all' })).toEqual([
      C,
    ]);
    expect(filterProjects([A, B, C], { search: '', status: 'all', customer: 'p-an-phat' })).toEqual(
      [A, C],
    );
    expect(
      filterProjects([A, B, C], { search: 'cong THANH toan', status: 'all', customer: 'all' }),
    ).toEqual([A]);
    expect(filterProjects([A, B, C], { search: 'da-c', status: 'all', customer: 'all' })).toEqual([
      C,
    ]);
  });
});

describe('getCustomerChoices', () => {
  it('lists each customer of the projects once, by name', () => {
    expect(getCustomerChoices([A, B, C])).toEqual([A.customer]);
  });
});

describe('sortProjects (2.3 dòng 7)', () => {
  it('puts the newest start first by default, a project without a start last', () => {
    expect(sortProjects([A, C, B], 'startDate', 'desc').map(({ id }) => id)).toEqual([
      'b',
      'a',
      'c',
    ]);
  });

  it('sorts by the column pressed', () => {
    expect(sortProjects([B, C, A], 'code', 'asc').map(({ id }) => id)).toEqual(['a', 'b', 'c']);
    expect(sortProjects([B, C, A], 'name', 'desc').map(({ id }) => id)).toEqual(['c', 'b', 'a']);
  });
});

describe('pages of 50 rows (NFR 7)', () => {
  const rows = Array.from({ length: 51 }, (_, index) =>
    makeProject({ id: `p${index}`, code: `DA-${index}` }),
  );

  it('cuts the rows into pages', () => {
    expect(getProjectPage(rows, 1)).toHaveLength(50);
    expect(getProjectPage(rows, 2)).toHaveLength(1);
  });

  it('opens the page of the selected row when no page is asked (QT-93 a)', () => {
    expect(resolveProjectPage(null, rows, 'p50')).toBe(2);
    expect(resolveProjectPage(9, rows, null)).toBe(2);
    expect(resolveProjectPage(null, rows, null)).toBe(1);
  });
});

describe('getRowAfterRemoval (QT-93 b)', () => {
  it('selects the row above, else below, else none', () => {
    expect(getRowAfterRemoval([A, B, C], 'b')).toBe('a');
    expect(getRowAfterRemoval([A, B, C], 'a')).toBe('b');
    expect(getRowAfterRemoval([A], 'a')).toBeNull();
  });
});

describe('getStatusFilterAfter (QT-93 a)', () => {
  it('follows the row to its new status only when the filter would hide it', () => {
    expect(getStatusFilterAfter('IN_PROGRESS', 'CLOSED')).toBe('CLOSED');
    expect(getStatusFilterAfter('CLOSED', 'IN_PROGRESS')).toBe('IN_PROGRESS');
    expect(getStatusFilterAfter('all', 'CLOSED')).toBe('all');
    expect(getStatusFilterAfter('IN_PROGRESS', undefined)).toBe('IN_PROGRESS');
  });
});

describe('getProjectActions (bước 4, 5, QT-63)', () => {
  it('offers Sửa, Đóng dự án and Xóa on an unused project in progress', () => {
    expect(getProjectActions(A, ALL)).toEqual(['edit', 'close', 'delete']);
  });

  it('offers no Xóa once the project is used, and Dùng lại once closed', () => {
    expect(getProjectActions({ ...A, isUsed: true }, ALL)).toEqual(['edit', 'close']);
    expect(getProjectActions({ ...C, isUsed: true }, ALL)).toEqual(['edit', 'reactivate']);
  });

  it('shows each button only with its permission', () => {
    expect(getProjectActions(A, { ...ALL, canDelete: false })).toEqual(['edit']);
    expect(getProjectActions(A, { ...ALL, canUpdate: false })).toEqual(['close', 'delete']);
  });
});

describe('sub items (luồng khai hạng mục con)', () => {
  const used = makeSubItem({ isUsed: true });
  const unused = makeSubItem();
  const stopped = makeSubItem({ status: ECatalogStatus.Inactive });

  it('takes a sub item only into a project in progress with a customer (1c, 1d)', () => {
    expect(canAddSubItem(A, true)).toBe(true);
    expect(canAddSubItem(B, true)).toBe(false);
    expect(canAddSubItem({ ...C, customer: A.customer }, true)).toBe(false);
    expect(canAddSubItem(A, false)).toBe(false);
  });

  it('stops a used sub item, deletes an unused one, restarts a stopped one', () => {
    expect(getSubItemActions(used, A, ALL)).toEqual(['edit', 'deactivate']);
    expect(getSubItemActions(unused, A, ALL)).toEqual(['edit', 'delete']);
    expect(getSubItemActions(stopped, A, ALL)).toEqual(['edit', 'reactivate']);
  });

  it('keeps "Sửa" on a stopped sub item for whoever may edit (QT-93 g, bước 1g)', () => {
    expect(getSubItemActions(stopped, A, { ...ALL, canDelete: false })).toEqual(['edit']);
    expect(getSubItemActions(stopped, A, { ...ALL, canUpdate: false })).toEqual(['reactivate']);
  });

  it('offers no "Sửa" once the project lost its customer, as the server refuses it (1d)', () => {
    const internal = { ...A, customer: null };
    expect(getSubItemActions(used, internal, ALL)).toEqual(['deactivate']);
    expect(getSubItemActions(stopped, internal, ALL)).toEqual(['reactivate']);
  });

  it('edits, stops or deletes under a closed project, never restarts (E23, bước 4)', () => {
    expect(getSubItemActions(used, C, ALL)).toEqual(['edit', 'deactivate']);
    expect(getSubItemActions(unused, C, ALL)).toEqual(['edit', 'delete']);
    expect(getSubItemActions(stopped, C, ALL)).toEqual(['edit']);
    expect(getSubItemActions(unused, { ...C, customer: null }, ALL)).toEqual(['edit', 'delete']);
  });

  it('marks a cost type that is no longer in use (1g)', () => {
    expect(isCostTypeStopped(makeCostType())).toBe(false);
    expect(isCostTypeStopped(makeCostType({ status: EExpenseItemStatus.Inactive }))).toBe(true);
  });
});

describe('withKept (QT-02 b, Bảng 4.15 dòng 5)', () => {
  it('adds the value the record holds when the choices no longer have it', () => {
    const kept = { id: 'u-left' };
    expect(withKept([{ id: 'u-dev' }], kept)).toEqual([{ id: 'u-dev' }, kept]);
    expect(withKept([kept], kept)).toEqual([kept]);
    expect(withKept([kept], null)).toEqual([kept]);
  });
});
