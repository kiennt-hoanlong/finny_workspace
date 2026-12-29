import { EAuditAction, EAuditModule, EAuditObjectType, ECompanyRole } from '@finny/shared';
import { ILastChange } from './audit-log.service';
import { describeChangeActor } from './change-actor';

const line: ILastChange = {
  seq: 7,
  action: EAuditAction.Update,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.Currency,
  objectId: 'XTS',
  after: null,
  companyId: null,
  traceId: 'trace-1',
  occurredAt: new Date('2027-01-12T03:05:00.000Z'),
  actorId: 'user-1',
  actorName: 'Nguyễn Văn A',
  before: null,
};

describe('describeChangeActor', () => {
  it('names who changed the record, the role they did it by, and when', async () => {
    expect(
      await describeChangeActor(line, new Date(), () =>
        Promise.resolve(ECompanyRole.ChiefAccountant),
      ),
    ).toEqual(['Nguyễn Văn A', 'CHIEF_ACCOUNTANT', '2027-01-12T03:05:00.000Z']);
  });

  it('leaves the role out when it cannot be told', async () => {
    expect((await describeChangeActor(line, new Date(), () => Promise.resolve(null)))[1]).toBe('');
  });

  it('asks for no role of the system, which holds none', async () => {
    const findRole = jest.fn();
    const own = { ...line, actorId: null, actorName: null };
    expect(await describeChangeActor(own, new Date(), findRole)).toEqual([
      '',
      '',
      '2027-01-12T03:05:00.000Z',
    ]);
    expect(findRole).not.toHaveBeenCalled();
  });

  it('gives only the fallback moment without a line', async () => {
    const fallback = new Date('2027-01-01T00:00:00.000Z');
    expect(await describeChangeActor(null, fallback, () => Promise.resolve(null))).toEqual([
      '',
      '',
      '2027-01-01T00:00:00.000Z',
    ]);
  });
});
