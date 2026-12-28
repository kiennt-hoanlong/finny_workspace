import { EApiErrorCode } from '@finny/shared';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SampleEntryStaleService } from './sample-entry-stale.service';

const AT = '2027-01-12T03:05:00.000Z';
const ACTOR = ['Trần Thị B', 'CHIEF_ACCOUNTANT', AT];

describe('SampleEntryStaleService (FIN-02 2.3 dòng 6)', () => {
  const findUnique = jest.fn();
  const staleRecords = { describeRemoval: jest.fn(), describeChange: jest.fn() };
  const tx = { sampleEntry: { findUnique } } as unknown as Prisma.TransactionClient;
  const context = { actorId: 'me', companyId: 'company-hl' } as never;
  const row = { id: 'se-1', code: 'NV060', updatedAt: new Date(AT) };
  const service = new SampleEntryStaleService(staleRecords as never);

  beforeEach(() => {
    jest.resetAllMocks();
    findUnique.mockResolvedValue(row);
  });

  it('gives the row of an entry that is still there', async () => {
    expect(await service.findForWrite(tx, 'se-1', context)).toBe(row);
    expect(staleRecords.describeRemoval).not.toHaveBeenCalled();
  });

  it('R27, R49 names the code of a deleted entry, then who deleted it and when', async () => {
    findUnique.mockResolvedValue(null);
    staleRecords.describeRemoval.mockResolvedValue({ values: { code: 'NV060' }, mentions: ACTOR });

    await expect(service.findForWrite(tx, 'se-1', context)).rejects.toMatchObject({
      code: EApiErrorCode.SampleEntryRemoved,
      mentions: ['NV060', ...ACTOR],
    });
  });

  it('R50 answers 404 for an entry the log never saw', async () => {
    findUnique.mockResolvedValue(null);
    staleRecords.describeRemoval.mockResolvedValue(null);

    await expect(service.findForWrite(tx, 'se-1', context)).rejects.toThrow(NotFoundException);
  });

  it('passes a save of the version read', async () => {
    await expect(service.assertUnchanged(tx, row as never, AT, context)).resolves.toBeUndefined();
  });

  it.each([
    ['E08', false, EApiErrorCode.SampleEntryChanged, ACTOR],
    ['E32', true, EApiErrorCode.SampleEntryChangedByYou, [AT]],
  ])('%s refuses a save over a newer one', async (_, isOwn, code, mentions) => {
    staleRecords.describeChange.mockResolvedValue({ isOwn, mentions });

    await expect(
      service.assertUnchanged(tx, row as never, '2027-01-12T03:00:00.000Z', context),
    ).rejects.toMatchObject({ code, mentions: ['NV060', ...mentions] });
  });
});
