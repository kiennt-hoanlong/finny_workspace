import { composeFileLinkKey, EAuditObjectType, ECompanyRole } from '@finny/shared';
import { resolveHistoryTarget } from './audit-record-history.rules';

describe('resolveHistoryTarget (FIN-21 UC-02 step 6)', () => {
  it('H12: a line about a record opens the history of that record', () => {
    expect(
      resolveHistoryTarget({ objectType: EAuditObjectType.Department, objectId: 'dep-1' }),
    ).toEqual({ objectType: EAuditObjectType.Department, objectId: 'dep-1' });
  });

  it.each([
    [EAuditObjectType.UserCompanyRole, 'user-1:company-1', EAuditObjectType.User, 'user-1'],
    [
      EAuditObjectType.UserCompanyRole,
      `user-1:company-1:${ECompanyRole.Accountant}`,
      EAuditObjectType.User,
      'user-1',
    ],
    [
      EAuditObjectType.RolePermission,
      `${ECompanyRole.Accountant}:FIN-13:post`,
      EAuditObjectType.Role,
      ECompanyRole.Accountant,
    ],
    [
      EAuditObjectType.FileLink,
      composeFileLinkKey(EAuditObjectType.Partner, 'partner-1', 'file-1'),
      EAuditObjectType.Partner,
      'partner-1',
    ],
  ])('H14: a line of %s (%s) opens the record it is part of', (objectType, objectId, kind, id) => {
    expect(resolveHistoryTarget({ objectType, objectId })).toEqual({
      objectType: kind,
      objectId: id,
    });
  });

  it.each([
    [EAuditObjectType.Role, 'KHONG_CO'],
    [EAuditObjectType.RolePermission, 'KHONG_CO:FIN-13:post'],
    [EAuditObjectType.FileLink, 'KHONG_CO:x:y'],
    [EAuditObjectType.FileLink, `${EAuditObjectType.Partner}`],
    [EAuditObjectType.UserCompanyRole, ':company-1'],
  ])('R15: a key of %s that names no record (%s) opens nothing', (objectType, objectId) => {
    expect(resolveHistoryTarget({ objectType, objectId })).toBeNull();
  });
});
