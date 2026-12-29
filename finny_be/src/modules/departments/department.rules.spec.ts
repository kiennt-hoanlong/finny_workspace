import { EApiErrorCode, EDepartmentStaffIssue, EDepartmentStatus } from '@finny/shared';
import { EmployeeStatus } from '@prisma/client';
import {
  checkDepartmentFields,
  checkHeadCandidate,
  checkInactiveLocks,
  computeDepartmentActions,
  computeHrWriteRights,
  findStaffLeft,
  IHeadCandidate,
} from './department.rules';

const CALLER = 'user-ns';
const WORKING: IHeadCandidate = {
  status: EmployeeStatus.ACTIVE,
  userId: 'user-qc',
  userName: 'Trưởng bộ phận QC',
  isUserActive: true,
  resignationDate: null,
  companyName: 'Mindra',
};

describe('department rules', () => {
  it('names every missing required field at once (3a)', () => {
    expect(checkDepartmentFields({ code: ' ', name: undefined }, () => true)).toEqual([
      { field: 'code', code: EApiErrorCode.FieldRequired, mentions: [] },
      { field: 'name', code: EApiErrorCode.FieldRequired, mentions: [] },
    ]);
    expect(checkDepartmentFields({ name: '' }, (key) => key !== 'code')).toEqual([
      { field: 'name', code: EApiErrorCode.FieldRequired, mentions: [] },
    ]);
    expect(checkDepartmentFields({ code: 'QC', name: 'Bộ phận QC' }, () => true)).toEqual([]);
  });

  it.each([
    ['KT-1_a.B', []],
    ['KẾ', [EApiErrorCode.DepartmentCodeInvalid]],
    ['K T', [EApiErrorCode.DepartmentCodeInvalid]],
    ['K/T', [EApiErrorCode.DepartmentCodeInvalid]],
    ['', [EApiErrorCode.FieldRequired]],
  ])('takes letters without marks, digits and - _ . in a new code: %j', (code, codes) => {
    const errors = checkDepartmentFields({ code, name: 'Nhóm' }, () => true);

    expect(errors.map((error) => error.code)).toEqual(codes);
  });

  it('locks every field but the mark of an inactive department (step 4)', () => {
    const all = { name: true, parentId: true, head: true };
    const none = { name: false, parentId: false, head: false };

    expect(checkInactiveLocks(EDepartmentStatus.Active, all)).toEqual([]);
    expect(checkInactiveLocks(EDepartmentStatus.Inactive, none)).toEqual([]);
    expect(checkInactiveLocks(EDepartmentStatus.Inactive, all).map(({ field }) => field)).toEqual([
      'name',
      'parentId',
      'headEmployeeId',
    ]);
  });

  it('names who is left in a department that is to stop, the employees first (5c)', () => {
    const employees = { code: EDepartmentStaffIssue.ActiveEmployees, count: 3 };
    const head = { code: EDepartmentStaffIssue.Head };

    expect(findStaffLeft({ activeEmployees: 0, headUserId: null })).toEqual([]);
    expect(findStaffLeft({ activeEmployees: 3, headUserId: null })).toEqual([employees]);
    expect(findStaffLeft({ activeEmployees: 0, headUserId: 'user-qc' })).toEqual([head]);
    expect(findStaffLeft({ activeEmployees: 3, headUserId: 'user-qc' })).toEqual([employees, head]);
  });

  describe('checkHeadCandidate (3d, QT-17 d, g)', () => {
    it('accepts a working, linked, active record of someone else', () => {
      expect(checkHeadCandidate(WORKING, CALLER)).toBeNull();
    });

    it.each([
      ['no record of this company', null, EApiErrorCode.DepartmentHeadNotEmployed, []],
      [
        'a record no longer working',
        { ...WORKING, status: EmployeeStatus.RESIGNED },
        EApiErrorCode.DepartmentHeadNotEmployed,
        [],
      ],
      [
        'a record not linked to an account',
        { ...WORKING, userId: null, userName: null },
        EApiErrorCode.DepartmentHeadNotLinked,
        [],
      ],
      [
        'a locked account',
        { ...WORKING, isUserActive: false },
        EApiErrorCode.UserLocked,
        ['Trưởng bộ phận QC'],
      ],
      [
        'a record with a last working day (QT-43.7 b)',
        { ...WORKING, resignationDate: '2027-01-20' },
        EApiErrorCode.PersonHasResignation,
        ['Trưởng bộ phận QC', '2027-01-20', 'Mindra'],
      ],
      ['the caller', { ...WORKING, userId: CALLER }, EApiErrorCode.CannotActOnSelf, []],
    ])('refuses %s, saying why', (_case, candidate, code, mentions) => {
      expect(checkHeadCandidate(candidate, CALLER)).toEqual({
        field: 'headEmployeeId',
        code,
        mentions,
      });
    });
  });

  describe('computeHrWriteRights (QT-31.6, QT-33, QT-16.2)', () => {
    const held = ['FIN-01-HR.view', 'FIN-01-HR.create', 'FIN-01-HR.update', 'FIN-01-HR.delete'];

    it('follows the cells of the FIN-01-HR row at the working company', () => {
      expect(
        computeHrWriteRights({ held, isAdministrator: false, isWorkingCompanyActive: true }),
      ).toEqual({ canCreate: true, canUpdate: true, canDelete: true });
      expect(
        computeHrWriteRights({
          held: ['FIN-01-HR.view', 'FIN-01-HR.update'],
          isAdministrator: false,
          isWorkingCompanyActive: true,
        }),
      ).toEqual({ canCreate: false, canUpdate: true, canDelete: false });
    });

    it('gives nothing to an administrator of any company, or at an inactive company', () => {
      const none = { canCreate: false, canUpdate: false, canDelete: false };

      expect(
        computeHrWriteRights({ held, isAdministrator: true, isWorkingCompanyActive: true }),
      ).toEqual(none);
      expect(
        computeHrWriteRights({ held, isAdministrator: false, isWorkingCompanyActive: false }),
      ).toEqual(none);
    });
  });

  it('offers to deactivate an active department and to reactivate an inactive one', () => {
    const rights = { canCreate: true, canUpdate: true, canDelete: true };

    expect(computeDepartmentActions(rights, EDepartmentStatus.Active)).toEqual({
      canEdit: true,
      canDeactivate: true,
      canReactivate: false,
      canDelete: true,
    });
    expect(computeDepartmentActions(rights, EDepartmentStatus.Inactive)).toEqual({
      canEdit: true,
      canDeactivate: false,
      canReactivate: true,
      canDelete: true,
    });
    expect(
      computeDepartmentActions(
        { canCreate: false, canUpdate: false, canDelete: false },
        EDepartmentStatus.Active,
      ),
    ).toEqual({ canEdit: false, canDeactivate: false, canReactivate: false, canDelete: false });
  });
});
