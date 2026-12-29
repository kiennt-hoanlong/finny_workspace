import { EAuditAction, EAuditObjectType } from '@finny/shared';
import { IStaleRecord, planLinkedEmployeeNames } from './linked-employee-names.step';

const STALE: IStaleRecord = {
  id: 'record-1',
  companyId: 'company-1',
  companyCode: 'HL',
  code: 'NV001',
  fullName: 'Nguyễn Văn A',
  name: 'Nguyễn Văn An',
};

describe('planLinkedEmployeeNames (TASK-1419)', () => {
  it('H65 gives each record the name of its account, with a line of the log at its company', () => {
    const plan = planLinkedEmployeeNames([
      STALE,
      { ...STALE, id: 'record-2', companyId: 'company-2', companyCode: 'MDR', code: 'NV002' },
    ]);

    expect(plan.changes.map(({ text }) => text)).toEqual([
      'Hồ sơ NV001 của HL, họ và tên: Nguyễn Văn A -> Nguyễn Văn An',
      'Hồ sơ NV002 của MDR, họ và tên: Nguyễn Văn A -> Nguyễn Văn An',
    ]);
    expect(plan.changes[1]?.entry).toMatchObject({
      action: EAuditAction.Update,
      objectType: EAuditObjectType.Employee,
      objectId: 'record-2',
      companyId: 'company-2',
      before: { fullName: 'Nguyễn Văn A' },
      after: { fullName: 'Nguyễn Văn An' },
    });
  });

  it('H65 has nothing to do once every record goes by the name of its account', () => {
    expect(planLinkedEmployeeNames([]).changes).toEqual([]);
  });
});
