import { EApiErrorCode, EAuditAction } from '@finny/shared';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ExpenseItemChangesService } from './expense-item-changes.service';

const HL = 'company-hl';
const AT = new Date('2027-01-12T03:05:00.000Z');
const ITEM = { id: 'item-1', code: 'VP-DIEN', updatedAt: AT };

describe('ExpenseItemChangesService (FIN-02 2.3 dòng 6)', () => {
  const auditLog = { findLastChange: jest.fn() };
  const permissions = { findRolesAt: jest.fn() };
  const findUnique = jest.fn();
  const tx = { expenseItem: { findUnique } } as unknown as Prisma.TransactionClient;
  const context = { actorId: 'me', companyId: HL };
  const service = new ExpenseItemChangesService(auditLog as never, permissions as never);
  const caught = (work: Promise<unknown>) => work.catch((error: unknown) => error);

  const lastChange = (actorId: string, before: object = {}) =>
    auditLog.findLastChange.mockResolvedValue({
      occurredAt: AT,
      actorId,
      actorName: 'Trần Thị B',
      before,
    });

  beforeEach(() => {
    jest.resetAllMocks();
    permissions.findRolesAt.mockResolvedValue(['CHIEF_ACCOUNTANT']);
  });

  it('lets a save through when nobody saved since', async () => {
    await expect(
      service.assertUnchanged(tx, ITEM, AT.toISOString(), context as never),
    ).resolves.toBeUndefined();
  });

  it('E20 MSG-CHUNG-02 names who else saved it, their role and when', async () => {
    lastChange('other');

    const refused = await caught(
      service.assertUnchanged(tx, ITEM, '2027-01-01T00:00:00.000Z', context as never),
    );

    expect(refused).toMatchObject({
      code: EApiErrorCode.ExpenseItemChanged,
      mentions: ['VP-DIEN', 'Trần Thị B', 'CHIEF_ACCOUNTANT', AT.toISOString()],
    });
  });

  it('E25 MSG-CHUNG-03 tells the caller they saved it themselves', async () => {
    lastChange('me');

    const refused = await caught(
      service.assertUnchanged(tx, ITEM, '2027-01-01T00:00:00.000Z', context as never),
    );

    expect(refused).toMatchObject({
      code: EApiErrorCode.ExpenseItemChangedByYou,
      mentions: ['VP-DIEN', AT.toISOString()],
    });
  });

  it('E26 MSG-CHUNG-10 names who deleted the item, from the log', async () => {
    findUnique.mockResolvedValue(null);
    lastChange('other', { code: 'VP-DIEN' });

    const refused = await caught(service.findRow(tx, 'item-1', context as never));

    expect(refused).toMatchObject({
      code: EApiErrorCode.ExpenseItemRemoved,
      mentions: ['VP-DIEN', 'Trần Thị B', 'CHIEF_ACCOUNTANT', AT.toISOString()],
    });
    expect(auditLog.findLastChange).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ objectId: 'item-1', actions: [EAuditAction.Delete] }),
    );
  });

  it('an id the log never saw deleted is not found', async () => {
    findUnique.mockResolvedValue(null);
    auditLog.findLastChange.mockResolvedValue(null);

    expect(await caught(service.findRow(tx, 'item-1', context as never))).toBeInstanceOf(
      NotFoundException,
    );
  });
});
