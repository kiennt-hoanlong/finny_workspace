import { EEmployeeStatus } from '@finny/shared';
import { composeEmployeeListWhere } from './employee-list.rules';

describe('composeEmployeeListWhere (FIN-01 Bảng 3.8)', () => {
  const companyId = 'company-1';

  it('keeps to the working company when no filter is set', () => {
    expect(composeEmployeeListWhere(companyId, {}, null)).toEqual({ companyId });
  });

  it('filters by status and department', () => {
    expect(
      composeEmployeeListWhere(
        companyId,
        { status: EEmployeeStatus.Resigned, departmentId: 'dept-1' },
        null,
      ),
    ).toEqual({ companyId, status: EEmployeeStatus.Resigned, departmentId: 'dept-1' });
  });

  it('keeps only records with a resignation date for "Có ngày nghỉ việc"', () => {
    expect(composeEmployeeListWhere(companyId, { hasResignationDate: true }, null)).toEqual({
      companyId,
      resignationDate: { not: null },
    });
  });

  it('keeps only records without a linked account for "Chưa nối tài khoản"', () => {
    expect(composeEmployeeListWhere(companyId, { isUnlinked: true }, null)).toEqual({
      companyId,
      userId: null,
    });
  });

  it('keeps only records without a citizen id for "Thiếu số CCCD", but a resigned prior leaver (QT-43.8 d)', () => {
    expect(composeEmployeeListWhere(companyId, { isMissingCitizenId: true }, null)).toEqual({
      companyId,
      citizenId: null,
      NOT: { isPriorLeaver: true, status: EEmployeeStatus.Resigned },
    });
  });

  it('ignores a flag sent as false', () => {
    expect(
      composeEmployeeListWhere(
        companyId,
        { hasResignationDate: false, isUnlinked: false, isMissingCitizenId: false },
        null,
      ),
    ).toEqual({ companyId });
  });

  it('keeps only the records the search matched, and none when it matched nothing', () => {
    expect(composeEmployeeListWhere(companyId, {}, ['a', 'b'])).toEqual({
      companyId,
      id: { in: ['a', 'b'] },
    });
    expect(composeEmployeeListWhere(companyId, {}, [])).toEqual({ companyId, id: { in: [] } });
  });

  it('combines every filter', () => {
    expect(
      composeEmployeeListWhere(
        companyId,
        {
          status: EEmployeeStatus.Active,
          departmentId: 'dept-1',
          hasResignationDate: true,
          isUnlinked: true,
          isMissingCitizenId: true,
        },
        ['a'],
      ),
    ).toEqual({
      companyId,
      status: EEmployeeStatus.Active,
      departmentId: 'dept-1',
      resignationDate: { not: null },
      userId: null,
      citizenId: null,
      NOT: { isPriorLeaver: true, status: EEmployeeStatus.Resigned },
      id: { in: ['a'] },
    });
  });
});
