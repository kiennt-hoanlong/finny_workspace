import { EApiErrorCode, EAuditAction, EAuditObjectType } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { RecordVersionsService } from './record-versions.service';

const READ_AT = '2027-01-12T03:00:00.000Z';
const SAVED_AT = '2027-01-12T03:05:00.000Z';
const OTHER = ['Trần Thị B', 'CHIEF_ACCOUNTANT', SAVED_AT];

describe('RecordVersionsService (FIN-01 mục 6 dòng 7, 12)', () => {
  const staleRecords = { describeChange: jest.fn(), describeRemoval: jest.fn() };
  const service = new RecordVersionsService(staleRecords as never);
  const tx = {} as Prisma.TransactionClient;
  const context = { actorId: 'me' } as never;
  const record = {
    objectType: EAuditObjectType.Project,
    objectId: 'p-1',
    names: ['DA-01'] as const,
    updatedAt: new Date(SAVED_AT),
  };
  const conflict = (code: EApiErrorCode, mentions: string[]) =>
    expect.objectContaining({ code, mentions }) as unknown;

  beforeEach(() => jest.resetAllMocks());

  describe('assertFresh', () => {
    it('writes over the version it was read on, without asking the log', async () => {
      await expect(service.assertFresh(tx, record, SAVED_AT, context, false)).resolves.toBe(
        'write',
      );
      expect(staleRecords.describeChange).not.toHaveBeenCalled();
    });

    it.each([[true], [false]])(
      'refuses over a save of someone else, the same content or not (%s)',
      async (isSame) => {
        staleRecords.describeChange.mockResolvedValue({ isOwn: false, mentions: OTHER });

        await expect(service.assertFresh(tx, record, READ_AT, context, isSame)).rejects.toEqual(
          conflict(EApiErrorCode.RecordChanged, ['PROJECT', 'DA-01', '', ...OTHER]),
        );
      },
    );

    it('refuses other content over a save of the caller', async () => {
      staleRecords.describeChange.mockResolvedValue({ isOwn: true, mentions: [SAVED_AT] });

      await expect(service.assertFresh(tx, record, READ_AT, context, false)).rejects.toEqual(
        conflict(EApiErrorCode.RecordChangedByYou, ['PROJECT', 'DA-01', '', SAVED_AT]),
      );
    });

    it('takes the same content again from the caller for the save already made', async () => {
      staleRecords.describeChange.mockResolvedValue({ isOwn: true, mentions: [SAVED_AT] });

      await expect(service.assertFresh(tx, record, READ_AT, context, true)).resolves.toBe('repeat');
    });

    it('FIN-03 mục 6 takes nothing saved for a version too', async () => {
      const emptied = { ...record, updatedAt: null };
      staleRecords.describeChange.mockResolvedValue({ isOwn: false, mentions: OTHER });
      const changed = conflict(EApiErrorCode.RecordChanged, ['PROJECT', 'DA-01', '', ...OTHER]);

      await expect(service.assertFresh(tx, emptied, null, context, false)).resolves.toBe('write');
      expect(staleRecords.describeChange).not.toHaveBeenCalled();
      // Emptied since it was read, or saved since the page saw nothing.
      await expect(service.assertFresh(tx, emptied, READ_AT, context, false)).rejects.toEqual(
        changed,
      );
      await expect(service.assertFresh(tx, record, null, context, false)).rejects.toEqual(changed);
    });
  });

  describe('assertMove', () => {
    const done = new AppException(409, EApiErrorCode.ProjectStatusChanged, 'done');
    const move = (current: string) => ({
      current,
      from: 'ACTIVE',
      to: 'INACTIVE',
      alreadyDone: () => done,
    });

    it('checks the version while the status is still to change', async () => {
      staleRecords.describeChange.mockResolvedValue({ isOwn: true, mentions: [SAVED_AT] });

      await expect(service.assertMove(tx, record, SAVED_AT, context, move('ACTIVE'))).resolves.toBe(
        'write',
      );
      await expect(
        service.assertMove(tx, record, READ_AT, context, move('ACTIVE')),
      ).rejects.toEqual(
        conflict(EApiErrorCode.RecordChangedByYou, ['PROJECT', 'DA-01', '', SAVED_AT]),
      );
    });

    it('is a repeat for whoever moved it, told as done to anyone else', async () => {
      staleRecords.describeChange.mockResolvedValueOnce({ isOwn: true, mentions: [SAVED_AT] });
      await expect(
        service.assertMove(tx, record, READ_AT, context, move('INACTIVE')),
      ).resolves.toBe('repeat');

      staleRecords.describeChange.mockResolvedValueOnce({ isOwn: false, mentions: OTHER });
      await expect(
        service.assertMove(tx, record, SAVED_AT, context, move('INACTIVE')),
      ).rejects.toBe(done);

      const [, asked] = staleRecords.describeChange.mock.calls[0] as [unknown, object];
      expect(asked).toMatchObject({
        actions: [EAuditAction.Update],
        match: {
          AND: [
            { before: { path: ['status'], equals: 'ACTIVE' } },
            { after: { path: ['status'], equals: 'INACTIVE' } },
          ],
        },
      });
    });

    it('FIN-03 mục 6 asks who moved another field, a flag included, of its own lines', async () => {
      staleRecords.describeChange.mockResolvedValue({ isOwn: true, mentions: [SAVED_AT] });
      const alsoSavedBy = [{ objectType: EAuditObjectType.PartnerAlias }];

      await service.assertMove(tx, { ...record, alsoSavedBy }, READ_AT, context, {
        field: 'isDefault',
        current: true,
        from: false,
        to: true,
        alreadyDone: () => done,
      });

      const [, asked] = staleRecords.describeChange.mock.calls[0] as [unknown, object];
      expect(asked).toMatchObject({
        alsoSavedBy: [],
        match: {
          AND: [
            { before: { path: ['isDefault'], equals: false } },
            { after: { path: ['isDefault'], equals: true } },
          ],
        },
      });
    });
  });

  describe('settleMissing', () => {
    const removal = (isOwn: boolean) => ({
      isOwn,
      values: { code: 'DA-01' },
      companyId: null,
      mentions: OTHER,
    });
    const ask = (isDelete: boolean) =>
      service.settleMissing(tx, record, context, { isDelete, namesOf: () => ['DA-01'] });
    const removed = conflict(EApiErrorCode.RecordRemoved, ['PROJECT', 'DA-01', '', ...OTHER]);

    it('knows nothing of a record the log never saw deleted', async () => {
      staleRecords.describeRemoval.mockResolvedValue(null);
      await expect(ask(true)).resolves.toBeNull();
    });

    it('says who deleted it, to anyone but the one deleting it again', async () => {
      staleRecords.describeRemoval.mockResolvedValue(removal(false));
      await expect(ask(true)).rejects.toEqual(removed);
      await expect(ask(false)).rejects.toEqual(removed);

      staleRecords.describeRemoval.mockResolvedValue(removal(true));
      await expect(ask(false)).rejects.toEqual(removed);
      await expect(ask(true)).resolves.toBe('repeat');
    });

    it('calls a part of a record by its own name', async () => {
      staleRecords.describeRemoval.mockResolvedValue(removal(false));
      const part = { ...record, part: 'PROJECT_OLD_CODE' };

      await expect(
        service.settleMissing(tx, part, context, { isDelete: true, namesOf: () => ['DA-00'] }),
      ).rejects.toEqual(
        conflict(EApiErrorCode.RecordRemoved, ['PROJECT_OLD_CODE', 'DA-00', '', ...OTHER]),
      );
    });

    it('asks the record it went with only when it has no line of its own', async () => {
      const goneWith = { objectType: EAuditObjectType.Project, objectId: 'parent' };
      const askWithParent = () =>
        service.settleMissing(tx, record, context, {
          isDelete: false,
          namesOf: () => ['DA-01'],
          goneWith,
        });

      staleRecords.describeRemoval
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(removal(false));
      await expect(askWithParent()).rejects.toEqual(removed);
      expect(staleRecords.describeRemoval).toHaveBeenLastCalledWith(tx, goneWith, context);

      staleRecords.describeRemoval.mockClear().mockResolvedValueOnce(removal(false));
      await expect(askWithParent()).rejects.toEqual(removed);
      expect(staleRecords.describeRemoval).toHaveBeenCalledTimes(1);
    });
  });
});
