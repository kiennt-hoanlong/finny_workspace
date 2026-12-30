import { EAuditAction, EAuditObjectType } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { StaleRecordService } from './stale-record.service';

const AT = new Date('2027-01-12T03:05:00.000Z');

describe('StaleRecordService (FIN-02 2.3 dòng 6)', () => {
  const auditLog = { findLastChange: jest.fn() };
  const permissions = { findRoleOfChange: jest.fn() };
  const tx = {} as Prisma.TransactionClient;
  const context = { actorId: 'me', companyId: 'company-hl' };
  const record = { objectType: EAuditObjectType.CashFlowMapping, objectId: 'row-1' };
  const service = new StaleRecordService(auditLog as never, permissions as never);

  const lastChange = (actorId: string, before: object = {}) =>
    auditLog.findLastChange.mockResolvedValue({
      occurredAt: AT,
      actorId,
      actorName: 'Trần Thị B',
      before,
      companyId: null,
    });

  beforeEach(() => {
    jest.resetAllMocks();
    permissions.findRoleOfChange.mockResolvedValue('CHIEF_ACCOUNTANT');
  });

  it('E39 names who else saved the record, their role and when (MSG-CHUNG-02)', async () => {
    lastChange('other');

    expect(await service.describeChange(tx, record, AT, context as never)).toEqual({
      isOwn: false,
      mentions: ['Trần Thị B', 'CHIEF_ACCOUNTANT', AT.toISOString()],
    });
  });

  it('E40 tells the caller they saved it themselves (MSG-CHUNG-03)', async () => {
    lastChange('me');

    expect(await service.describeChange(tx, record, AT, context as never)).toEqual({
      isOwn: true,
      mentions: [AT.toISOString()],
    });
  });

  it('FIN-02 US-04 E71 asks for the lines of a record of a company, logged under its own action', async () => {
    lastChange('other');
    const match = { after: { path: ['key'], equals: 'K' } };
    const asked = {
      objectType: EAuditObjectType.AccountingPolicy,
      objectId: 'fy-1',
      companyId: 'company-hl',
      actions: [EAuditAction.ChangePolicy],
      match,
    };

    await service.describeChange(tx, record, AT, context as never);
    await service.describeChange(tx, asked, AT, context as never);

    expect(auditLog.findLastChange).toHaveBeenNthCalledWith(1, tx, {
      ...record,
      companyId: null,
      actions: [EAuditAction.Update, EAuditAction.Create],
    });
    expect(auditLog.findLastChange).toHaveBeenNthCalledWith(2, tx, asked);
  });

  it('FIN-03 mục 6 tells of the newest save, among the lines of other records too', async () => {
    const alias = { objectType: EAuditObjectType.PartnerAlias, actions: [EAuditAction.Delete] };
    const asked = { ...record, alsoSavedBy: [alias] };
    const line = (seq: number, actorName: string) => ({ seq, actorName, occurredAt: AT });
    const tellOf = async (own: object | null, other: object | null) => {
      auditLog.findLastChange.mockResolvedValueOnce(own).mockResolvedValueOnce(other);
      const { mentions } = await service.describeChange(tx, asked, AT, context as never);
      return mentions[0];
    };

    expect(await tellOf(line(3, 'Trần Thị B'), line(5, 'Lê Văn C'))).toBe('Lê Văn C');
    expect(await tellOf(line(7, 'Trần Thị B'), line(5, 'Lê Văn C'))).toBe('Trần Thị B');
    expect(await tellOf(line(3, 'Trần Thị B'), null)).toBe('Trần Thị B');
    expect(await tellOf(null, null)).toBe('');
    expect(auditLog.findLastChange).toHaveBeenNthCalledWith(2, tx, { ...alias, companyId: null });
  });

  it('E41 names who deleted the record, with the values it had (MSG-CHUNG-10)', async () => {
    lastChange('other', { code: '331' });

    expect(await service.describeRemoval(tx, record, context as never)).toEqual({
      isOwn: false,
      companyId: null,
      values: { code: '331' },
      mentions: ['Trần Thị B', 'CHIEF_ACCOUNTANT', AT.toISOString()],
    });
    expect(auditLog.findLastChange).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ objectId: 'row-1', actions: [EAuditAction.Delete] }),
    );
  });

  it('FIN-03 UC 4.3 step 7 looks for a part taken off among the changes of its record', async () => {
    lastChange('other', { oldCode: 'DT00131' });
    const match = { before: { path: ['oldCode'], equals: 'DT00131' } };
    const part = { ...record, part: 'PARTNER_OLD_CODE', match };

    expect(await service.describeRemoval(tx, part, context as never)).toMatchObject({
      isOwn: false,
      values: { oldCode: 'DT00131' },
    });
    expect(auditLog.findLastChange).toHaveBeenCalledWith(tx, {
      ...record,
      companyId: null,
      actions: [EAuditAction.Update],
      match,
    });
  });

  it('FIN-03 mục 6 tells a deletion the caller made from one somebody else did', async () => {
    lastChange('me', { code: '331' });
    const own = await service.describeRemoval(tx, record, context as never);
    lastChange('me', { code: '331' });
    const ofNobody = await service.describeRemoval(tx, record, { companyId: null } as never);

    expect([own?.isOwn, ofNobody?.isOwn]).toEqual([true, false]);
  });

  it('R24 knows nothing of a record the log never saw deleted', async () => {
    auditLog.findLastChange.mockResolvedValue(null);

    expect(await service.describeRemoval(tx, record, context as never)).toBeNull();
  });
});
