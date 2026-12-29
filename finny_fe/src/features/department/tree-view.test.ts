import { EDepartmentStatus } from '@finny/shared';

import { filterDepartmentTree, getVisibleTreeLines } from './tree-view';

import type { IDepartmentTreeRow } from '@finny/shared';

const row = (id: string, depth: number): IDepartmentTreeRow => ({
  id,
  code: id,
  name: id,
  parentId: null,
  head: null,
  status: EDepartmentStatus.Active,
  isHrDepartment: false,
  updatedAt: '2027-01-05T02:00:00.000Z',
  depth,
  activeEmployeeCount: 0,
  actions: { canEdit: false, canDeactivate: false, canReactivate: false, canDelete: false },
});

// BGD > (CL, KD > (X), PT), QC
const ROWS = [row('BGD', 0), row('CL', 1), row('KD', 1), row('X', 2), row('PT', 1), row('QC', 0)];

const linesOf = (closed: string[]): string[] =>
  getVisibleTreeLines(ROWS, new Set(closed)).map(({ row: { id }, kind }) => `${id}:${kind}`);

describe('getVisibleTreeLines', () => {
  it('shows every row, a branch open, when nothing is closed', () => {
    expect(linesOf([])).toEqual([
      'BGD:expanded',
      'CL:leaf',
      'KD:expanded',
      'X:leaf',
      'PT:leaf',
      'QC:leaf',
    ]);
  });

  it('leaves out every row under a closed branch', () => {
    expect(linesOf(['BGD'])).toEqual(['BGD:collapsed', 'QC:leaf']);
  });

  it('keeps the rows after a closed branch at the same depth', () => {
    expect(linesOf(['KD'])).toEqual([
      'BGD:expanded',
      'CL:leaf',
      'KD:collapsed',
      'PT:leaf',
      'QC:leaf',
    ]);
  });
});

describe('filterDepartmentTree (Bảng 3.8)', () => {
  const { Active, Inactive } = EDepartmentStatus;
  const at = (
    id: string,
    parentId: string | null,
    depth: number,
    status: EDepartmentStatus = Active,
    name = id,
  ): IDepartmentTreeRow => ({ ...row(id, depth), parentId, status, name });
  const TREE = [
    at('BGD', null, 0, Active, 'Ban Giám đốc'),
    at('KD', 'BGD', 1, Active, 'Khối Kinh doanh'),
    at('KD1', 'KD', 2, Inactive, 'Đội bán lẻ'),
    at('KD2', 'KD', 2, Active, 'Đội bán buôn'),
    at('CU', null, 0, Inactive, 'Khối cũ'),
    at('CU1', 'CU', 1, Inactive, 'Tổ cũ'),
  ];
  const find = (q: string, status: EDepartmentStatus | null = null) => {
    const { rows, dimmedIds, matchCount } = filterDepartmentTree(TREE, { q, status });
    return {
      rows: rows.map(({ id }) => (dimmedIds.has(id) ? `(${id})` : id)).join(' '),
      matchCount,
    };
  };

  it.each([
    ['nothing asked for', '', null, 'BGD KD KD1 KD2 CU CU1', 6],
    ['spaces alone', '  ', null, 'BGD KD KD1 KD2 CU CU1', 6],
    ['a code, in lower case, with its parents', 'kd2', null, 'BGD KD KD2', 1],
    ['a name without its marks, spaces around it', ' doi BAN le ', null, 'BGD KD KD1', 1],
    ['a name with its marks', 'Đội', null, 'BGD KD KD1 KD2', 2],
    ['a parent alone, not what is under it', 'khối kinh', null, 'BGD KD', 1],
    ['a status, its parents of another one dimmed', '', Inactive, '(BGD) (KD) KD1 CU CU1', 3],
    ['the other status', '', Active, 'BGD KD KD2', 3],
    ['a search within a status', 'le', Inactive, '(BGD) (KD) KD1', 1],
    ['a parent of the status asked for, not dimmed', 'tổ', Inactive, 'CU CU1', 1],
    ['nothing at all', 'lẻ', Active, '', 0],
  ])('finds %s', (_case, q, status, rows, matchCount) => {
    expect(find(q, status)).toEqual({ rows, matchCount });
  });
});
