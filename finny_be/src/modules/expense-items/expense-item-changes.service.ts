import { EApiErrorCode, EAuditAction, EAuditObjectType } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService, ILastChange } from '../audit-log/audit-log.service';
import { describeChangeActor } from '../audit-log/change-actor';
import { expenseItemConflictError } from './expense-item-errors';
import { EXPENSE_ITEM_SELECT, TExpenseItemRow } from './expense-item.view';

/** The code a "Xóa" line kept of the item. */
const readCode = (before: Prisma.JsonValue | null): string =>
  before !== null &&
  typeof before === 'object' &&
  !Array.isArray(before) &&
  typeof before.code === 'string'
    ? before.code
    : '';

/** FIN-02 2.3 dòng 6: what happened to an item since the page read it, from the audit log. */
@Injectable()
export class ExpenseItemChangesService {
  constructor(
    private readonly auditLog: AuditLogService,
    private readonly permissions: PermissionsService,
  ) {}

  /** The item to write; one deleted since names who deleted it (MSG-CHUNG-10). */
  async findRow(
    tx: Prisma.TransactionClient,
    id: string,
    context: IAuditContext,
  ): Promise<TExpenseItemRow> {
    const row = await tx.expenseItem.findUnique({ where: { id }, select: EXPENSE_ITEM_SELECT });
    if (row) {
      return row;
    }
    const line = await this.findLastChange(tx, id, [EAuditAction.Delete]);
    if (!line) {
      throw new NotFoundException('Expense item not found');
    }
    throw expenseItemConflictError({
      code: EApiErrorCode.ExpenseItemRemoved,
      mentions: [
        readCode(line.before),
        ...(await this.describeActor(tx, line, line.occurredAt, context)),
      ],
    });
  }

  /** Refuses a save over a newer one: the caller's own (MSG-CHUNG-03) or another's (MSG-CHUNG-02). */
  async assertUnchanged(
    tx: Prisma.TransactionClient,
    row: Pick<TExpenseItemRow, 'id' | 'code' | 'updatedAt'>,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<void> {
    if (row.updatedAt.getTime() === Date.parse(expectedUpdatedAt)) {
      return;
    }
    const line = await this.findLastChange(tx, row.id, [EAuditAction.Update, EAuditAction.Create]);
    if (line?.actorId && line.actorId === context.actorId) {
      throw expenseItemConflictError({
        code: EApiErrorCode.ExpenseItemChangedByYou,
        mentions: [row.code, line.occurredAt.toISOString()],
      });
    }
    throw expenseItemConflictError({
      code: EApiErrorCode.ExpenseItemChanged,
      mentions: [row.code, ...(await this.describeActor(tx, line, row.updatedAt, context))],
    });
  }

  private findLastChange(
    tx: Prisma.TransactionClient,
    objectId: string,
    actions: EAuditAction[],
  ): Promise<ILastChange | null> {
    return this.auditLog.findLastChange(tx, {
      objectType: EAuditObjectType.ExpenseItem,
      objectId,
      companyId: null,
      actions,
    });
  }

  private describeActor(
    tx: Prisma.TransactionClient,
    line: ILastChange | null,
    fallback: Date,
    { companyId }: IAuditContext,
  ): Promise<[string, string, string]> {
    return describeChangeActor(line, fallback, (actorId) =>
      companyId ? this.permissions.findRolesAt(tx, actorId, companyId) : Promise.resolve([]),
    );
  }
}
