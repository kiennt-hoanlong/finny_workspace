import { EDepartmentStatus } from '@finny/shared';
import { toDepartment } from './department.view';

describe('toDepartment', () => {
  it('answers the head by employee record, and no column it was not meant to', () => {
    const row = {
      id: 'department-1',
      code: 'QC',
      name: 'Bộ phận QC',
      parentId: null,
      status: EDepartmentStatus.Active,
      isHrDepartment: true,
      updatedAt: new Date('2027-01-05T02:15:00.000Z'),
      head: { id: 'employee-1', fullName: 'Trưởng bộ phận QC' },
      headUserId: 'user-1',
    };

    expect(toDepartment(row)).toEqual({
      id: 'department-1',
      code: 'QC',
      name: 'Bộ phận QC',
      parentId: null,
      head: { employeeId: 'employee-1', name: 'Trưởng bộ phận QC' },
      status: EDepartmentStatus.Active,
      isHrDepartment: true,
      updatedAt: '2027-01-05T02:15:00.000Z',
    });
  });
});
