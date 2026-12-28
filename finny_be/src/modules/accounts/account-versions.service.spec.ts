import { EApiErrorCode, EAuditAction, EAuditObjectType } from '@finny/shared';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { StaleRecordService } from '../access-control/stale-record.service';
import { AccountVersionsService } from './account-versions.service';

const HL = 'company-hl';
const AT = new Date('2027-01-12T03:05:00.000Z');
const OLDER = '2027-01-01T00:00:00.000Z';
const WHO = ['Trần Thị B', 'CHIEF_ACCOUNTANT', AT.toISOString()];
const SHARED = { id: 'a-1', code: '6417', companyId: null, updatedAt: AT };

describe('AccountVersionsService (FIN-02 2.3 dòng 6)', () => {
  const staleRecords = { describeChange: jest.fn(), describeRemoval: jest.fn() };
  const findFirst = jest.fn();
  const db = { account: { findFirst } } as unknown as Prisma.TransactionClient;
  const context = { actorId: 'me', companyId: HL } as IAuditContext;
  const service = new AccountVersionsService(staleRecords as unknown as StaleRecordService);
  const caught = (work: Promise<unknown>) => work.catch((error: unknown) => error);

  beforeEach(() => {
    jest.resetAllMocks();
  });

  describe('assertUnchanged', () => {
    it('lets a save of the version it holds through, whatever its offset', async () => {
      await service.assertUnchanged(db, SHARED, AT.toISOString(), context);
      await service.assertUnchanged(db, SHARED, '2027-01-12T10:05:00.000+07:00', context);

      expect(staleRecords.describeChange).not.toHaveBeenCalled();
    });

    it.each([
      ['a shared account', null, undefined],
      ['an own account', HL, HL],
    ])('H61, H64, H68 names who else saved %s, a level change too', async (_, companyId, asked) => {
      staleRecords.describeChange.mockResolvedValue({ isOwn: false, mentions: WHO });

      const refused = await caught(
        service.assertUnchanged(db, { ...SHARED, companyId }, OLDER, context),
      );

      expect(refused).toMatchObject({
        code: EApiErrorCode.AccountChanged,
        mentions: ['6417', ...WHO],
      });
      expect(staleRecords.describeChange).toHaveBeenCalledWith(
        db,
        {
          objectType: EAuditObjectType.Account,
          objectId: 'a-1',
          companyId: asked,
          actions: [EAuditAction.Update, EAuditAction.Create, EAuditAction.ChangePolicy],
        },
        AT,
        context,
      );
    });

    it('H63 tells the caller they saved it themselves', async () => {
      staleRecords.describeChange.mockResolvedValue({ isOwn: true, mentions: [AT.toISOString()] });

      expect(await caught(service.assertUnchanged(db, SHARED, OLDER, context))).toMatchObject({
        code: EApiErrorCode.AccountChangedByYou,
        mentions: ['6417', AT.toISOString()],
      });
    });
  });

  describe('findRow', () => {
    it('answers the account the company sees', async () => {
      findFirst.mockResolvedValue(SHARED);

      expect(await service.findRow(db, 'a-1', HL, context)).toBe(SHARED);
      expect(staleRecords.describeRemoval).not.toHaveBeenCalled();
    });

    it.each([
      ['a shared account', 1],
      ['an own account of the company', 2],
    ])('H71, H72 names who deleted %s', async (_, asked) => {
      findFirst.mockResolvedValue(null);
      const found = { values: { code: '6417' }, mentions: WHO };
      staleRecords.describeRemoval.mockResolvedValue(found);
      if (asked === 2) {
        staleRecords.describeRemoval.mockResolvedValueOnce(null);
      }

      expect(await caught(service.findRow(db, 'a-1', HL, context))).toMatchObject({
        code: EApiErrorCode.AccountRemoved,
        mentions: ['6417', ...WHO],
      });
      expect(staleRecords.describeRemoval).toHaveBeenCalledTimes(asked);
    });

    it('R72, R73 asks the log of the group and of this company only, then finds nothing', async () => {
      findFirst.mockResolvedValue(null);
      staleRecords.describeRemoval.mockResolvedValue(null);

      expect(await caught(service.findRow(db, 'a-1', HL, context))).toBeInstanceOf(
        NotFoundException,
      );
      expect(
        staleRecords.describeRemoval.mock.calls.map(([, record]: unknown[]) => record),
      ).toEqual([
        { objectType: EAuditObjectType.Account, objectId: 'a-1', companyId: undefined },
        { objectType: EAuditObjectType.Account, objectId: 'a-1', companyId: HL },
      ]);
    });
  });
});
