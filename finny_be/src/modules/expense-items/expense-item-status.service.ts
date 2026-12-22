import { EApiErrorCode, EAuditAction, EExpenseItemStatus, IExpenseItem } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { isForeignKeyViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ExpenseItemChangesService } from './expense-item-changes.service';
import { expenseItemConflictError } from './expense-item-errors';
import { ExpenseItemReadsService } from './expense-item-reads.service';
import { composeExpenseItemEntry } from './expense-item-writes.service';
import {
  findActivateConflict,
  findDeactivateConflict,
  findDeleteConflict,
  findReactivateConflict,
  IExpenseItemConflict,
} from './expense-item.rules';
import { toFacts } from './expense-item.view';

const { Active, Inactive, NotActivated } = EExpenseItemStatus;

/**
 * "Kích hoạt", "Ngừng dùng", "Dùng lại" (UC 4.9) and "Xóa" (UC 4.8). Each reads the item, its
 * group or its items and changes the status in one serializable transaction, so an item is never
 * active under a stopped group (E21).
 */
@Injectable()
export class ExpenseItemStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly reads: ExpenseItemReadsService,
    private readonly changes: ExpenseItemChangesService,
  ) {}

  /** 4.9 bước 2, 3: 2a, 2b. */
  async activate(id: string, context: IAuditContext): Promise<IExpenseItem> {
    await this.prisma.serializable(async (tx) => {
      const facts = toFacts(await this.changes.findRow(tx, id, context));
      this.refuse(findActivateConflict(facts));
      await this.moveStatus(tx, id, NotActivated, Active, context);
    });
    return this.reads.findOne(id);
  }

  /** Ngừng dùng 1, 1a, 1c. */
  async deactivate(id: string, context: IAuditContext): Promise<IExpenseItem> {
    await this.prisma.serializable(async (tx) => {
      const facts = toFacts(await this.changes.findRow(tx, id, context));
      const activeChildren = await tx.expenseItem.count({
        where: { parentId: id, status: Active },
      });
      this.refuse(findDeactivateConflict(facts, activeChildren));
      await this.moveStatus(tx, id, Active, Inactive, context);
    });
    return this.reads.findOne(id);
  }

  /** Dùng lại 3, 3a, 3b: no question first (issue #42). */
  async reactivate(id: string, context: IAuditContext): Promise<IExpenseItem> {
    await this.prisma.serializable(async (tx) => {
      const facts = toFacts(await this.changes.findRow(tx, id, context));
      this.refuse(findReactivateConflict(facts));
      await this.moveStatus(tx, id, Inactive, Active, context);
    });
    return this.reads.findOne(id);
  }

  /** Xóa 2, 2a, 2b, 2c: the documents go with it (QT-42 b). The foreign keys settle a use in between. */
  async remove(id: string, context: IAuditContext): Promise<void> {
    try {
      await this.prisma.serializable(async (tx) => {
        const row = await this.changes.findRow(tx, id, context);
        const children = await tx.expenseItem.count({ where: { parentId: id } });
        this.refuse(findDeleteConflict(toFacts(row), children));
        await tx.expenseItem.delete({ where: { id } });
        await this.auditLog.record(
          tx,
          context,
          composeExpenseItemEntry(
            EAuditAction.Delete,
            id,
            { code: row.code, name: row.name, parentId: row.parentId, documents: row.documents },
            null,
          ),
        );
      });
    } catch (error) {
      if (isForeignKeyViolation(error, '_fkey')) {
        throw expenseItemConflictError({ code: EApiErrorCode.ExpenseItemInUse, mentions: [] });
      }
      throw error;
    }
  }

  private refuse(conflict: IExpenseItemConflict | null): void {
    if (conflict) {
      throw expenseItemConflictError(conflict);
    }
  }

  private async moveStatus(
    tx: Prisma.TransactionClient,
    id: string,
    from: EExpenseItemStatus,
    to: EExpenseItemStatus,
    context: IAuditContext,
  ): Promise<void> {
    await tx.expenseItem.update({ where: { id, status: from }, data: { status: to } });
    await this.auditLog.record(
      tx,
      context,
      composeExpenseItemEntry(EAuditAction.Update, id, { status: from }, { status: to }),
    );
  }
}
