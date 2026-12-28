import { EApiErrorCode } from '@finny/shared';
import { SampleEntryStatusService } from './sample-entry-status.service';
import { sampleEntryRefusal } from './sample-entry.errors';

describe('SampleEntryStatusService', () => {
  const sampleEntry = { findUnique: jest.fn(), update: jest.fn(), delete: jest.fn() };
  const tx = { sampleEntry };
  const prisma = { serializable: (work: (client: typeof tx) => Promise<unknown>) => work(tx) };
  const auditLog = { record: jest.fn() };
  const stale = { findForWrite: jest.fn() };
  const context = { actorId: 'me', companyId: 'company-hl' } as never;
  const service = new SampleEntryStatusService(
    prisma as never,
    auditLog as never,
    { findOne: jest.fn() } as never,
    stale as never,
  );

  it.each(['deactivate', 'reactivate', 'remove'] as const)(
    'R49 %s of an entry deleted since it was read says who deleted it and writes nothing',
    async (command) => {
      const removed = sampleEntryRefusal({
        code: EApiErrorCode.SampleEntryRemoved,
        mentions: ['NV060', 'Trần Thị B', 'CHIEF_ACCOUNTANT', '2027-01-12T03:05:00.000Z'],
      });
      sampleEntry.findUnique.mockResolvedValue(null);
      stale.findForWrite.mockRejectedValue(removed);

      await expect(service[command]('se-1', context)).rejects.toBe(removed);

      expect(stale.findForWrite).toHaveBeenCalledWith(tx, 'se-1', context);
      expect(sampleEntry.update).not.toHaveBeenCalled();
      expect(sampleEntry.delete).not.toHaveBeenCalled();
      expect(auditLog.record).not.toHaveBeenCalled();
    },
  );
});
