import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { UpdateEmployeeDto } from './update-employee.dto';

const read = (body: Record<string, unknown>): UpdateEmployeeDto =>
  plainToInstance(UpdateEmployeeDto, {
    fullName: 'A',
    userId: null,
    departmentId: 'dep-1',
    jobTitle: null,
    managerId: null,
    hireDate: null,
    updatedAt: '2027-01-11T02:00:00.000Z',
    ...body,
  });

describe('personal number fields (story question 7)', () => {
  it('drops spaces and dashes, so a number typed two ways is one number', () => {
    const dto = read({ citizenId: ' 001-190 012345 ', socialInsuranceNo: '0123 456 789' });

    expect(dto.citizenId).toBe('001190012345');
    expect(dto.socialInsuranceNo).toBe('0123456789');
    expect(validateSync(dto)).toEqual([]);
  });

  it('reads a blank number as none, and keeps one left out as it is', () => {
    const dto = read({ citizenId: '  ' });

    expect(dto.citizenId).toBeNull();
    expect(dto.personalTaxCode).toBeUndefined();
  });
});
