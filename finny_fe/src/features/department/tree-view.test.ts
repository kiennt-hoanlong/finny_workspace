import { EDepartmentStatus } from '@finny/shared';

import { getVisibleTreeLines } from './tree-view';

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
