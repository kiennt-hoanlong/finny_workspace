import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EExpenseItemStatus,
  foldSearchText,
  IExpenseItem,
  ISaveExpenseItemInput,
  IUpdateExpenseItemInput,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { CatalogStatus, Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { uniqueViolationFields } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { ExpenseItemChangesService } from './expense-item-changes.service';
import { expenseItemConflictError } from './expense-item-errors';
import { ExpenseItemReadsService } from './expense-item-reads.service';
import {
  composeSaveData,
  findSaveConflict,
  findUpdateConflict,
  IExpenseItemConflict,
  IExpenseParentFacts,
} from './expense-item.rules';
import { toFacts } from './expense-item.view';

/** Expense items are shared by the group: a line of the log belongs to no company. */
export const composeExpenseItemEntry = (
  action: EAuditAction,
  id: string,
  before: object | null,
  after: object | null,
): IAuditEntry => ({
  action,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.ExpenseItem,
  objectId: id,
  companyId: null,
  before: before && { ...before },
  after: after && { ...after },
});

/** The values a log line keeps of an item, before or after a save (QT-41 e reads them). */
const valuesOf = (row: {
  code: string;
  name: string;
  parentId: string | null;
  nature: string;
  costElement: string | null;
  suggestedAccountId: string | null;
  isDeductible: boolean;
  legalBasis: string | null;
  deductionCondition: string | null;
  documents: readonly object[];
}) => ({
  code: row.code,
  name: row.name,
  parentId: row.parentId,
  nature: row.nature,
  costElement: row.costElement,
  suggestedAccountId: row.suggestedAccountId,
  isDeductible: row.isDeductible,
  legalBasis: row.legalBasis,
  deductionCondition: row.deductionCondition,
  documents: row.documents,
});

interface ISaveContext {
  parent: (IExpenseParentFacts & { id: string }) | null;
  account: {
    id: string;
    code: string;
    isShared: boolean;
    isActive: boolean;
    isKept: boolean;
  } | null;
  isParentKept: boolean;
}

/** What the item had before the save: nothing for a new one. */
interface ICurrentLinks {
  parentId: string | null;
  suggestedAccountId: string | null;
}

const NO_LINKS: ICurrentLinks = { parentId: null, suggestedAccountId: null };

/**
 * "Thêm hạng mục" and "Sửa" (UC 4.8). An item is saved with its documents in one transaction; the
 * unique indexes on `code` and `nameFold` settle two saves at once (5b, 5b1, E19).
 */
@Injectable()
export class ExpenseItemWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly reads: ExpenseItemReadsService,
    private readonly changes: ExpenseItemChangesService,
  ) {}

  /** 4.8 bước 2 đến 6: the item starts not activated (QT-41 a). */
  async create(input: ISaveExpenseItemInput, context: IAuditContext): Promise<IExpenseItem> {
    const data = composeSaveData(input, null);
    const nameFold = foldSearchText(input.name);
    const id = await this.saving(input.code, nameFold, null, async (tx) => {
      const found = await this.readSaveContext(tx, input, NO_LINKS);
      // Diagram 17: 5b, 5b1 first, then 5c to 5g.
      await this.assertFree(tx, input.code, nameFold, null);
      this.refuse(
        findSaveConflict({
          ...input,
          ...found,
          current: null,
          documentNames: data.documents.map((document) => document.name),
        }),
      );
      const created = await tx.expenseItem.create({
        data: {
          code: input.code,
          name: input.name,
          nameFold,
          parentId: found.parent?.id ?? null,
          level: found.parent ? 2 : 1,
          nature: input.nature,
          costElement: data.costElement,
          suggestedAccountId: found.account?.id ?? null,
          isDeductible: input.isDeductible,
          legalBasis: data.legalBasis,
          deductionCondition: data.deductionCondition,
          status: EExpenseItemStatus.NotActivated,
          documents: { create: data.documents },
        },
        select: { id: true },
      });
      await this.auditLog.record(
        tx,
        context,
        composeExpenseItemEntry(
          EAuditAction.Create,
          created.id,
          null,
          valuesOf({
            ...input,
            ...data,
            parentId: found.parent?.id ?? null,
            suggestedAccountId: found.account?.id ?? null,
          }),
        ),
      );
      return created.id;
    });
    return this.reads.findOne(id);
  }

  /** Luồng sửa 1, 1a, 2c; another save since the form read it refuses this one. */
  async update(
    id: string,
    input: IUpdateExpenseItemInput,
    context: IAuditContext,
  ): Promise<IExpenseItem> {
    const nameFold = foldSearchText(input.name);
    await this.saving(input.code, nameFold, id, async (tx) => {
      const row = await this.changes.findRow(tx, id, context);
      const data = composeSaveData(input, row);
      const found = await this.readSaveContext(tx, input, {
        parentId: row.parentId,
        suggestedAccountId: row.suggestedAccount?.id ?? null,
      });
      const current = toFacts(row);
      this.refuse(
        findUpdateConflict(
          current,
          { code: input.code, parentCode: found.parent?.code ?? null },
          {
            ...current,
            level: found.parent ? 2 : 1,
            isDeductible: input.isDeductible,
            legalBasis: data.legalBasis,
            deductionCondition: data.deductionCondition,
            documents: data.documents,
            parent: found.parent,
          },
        ),
      );
      // Diagram 17: 5b, 5b1, then 5c to 5g; the rules before the stale check (R45).
      await this.assertFree(tx, input.code, nameFold, id);
      this.refuse(
        findSaveConflict({
          ...input,
          ...found,
          current,
          documentNames: data.documents.map((document) => document.name),
        }),
      );
      await this.changes.assertUnchanged(tx, row, input.expectedUpdatedAt, context);
      await this.assertStaysTwoLevels(tx, id, row.level, found.parent);
      const after = valuesOf({
        ...input,
        ...data,
        parentId: found.parent?.id ?? null,
        suggestedAccountId: found.account?.id ?? null,
      });
      await tx.expenseItemDocument.deleteMany({ where: { expenseItemId: id } });
      await tx.expenseItem.update({
        where: { id },
        data: {
          code: input.code,
          name: input.name,
          nameFold,
          parentId: after.parentId,
          level: found.parent ? 2 : 1,
          nature: input.nature,
          costElement: data.costElement,
          suggestedAccountId: after.suggestedAccountId,
          isDeductible: input.isDeductible,
          legalBasis: data.legalBasis,
          deductionCondition: data.deductionCondition,
          documents: { create: data.documents },
        },
      });
      await this.auditLog.record(
        tx,
        context,
        composeExpenseItemEntry(
          EAuditAction.Update,
          id,
          valuesOf({ ...row, suggestedAccountId: row.suggestedAccount?.id ?? null }),
          after,
        ),
      );
    });
    return this.reads.findOne(id);
  }

  /** 5c (QT-38 b): an item is not its own parent, and a group with items does not move under another. */
  private async assertStaysTwoLevels(
    tx: Prisma.TransactionClient,
    id: string,
    level: number,
    parent: ISaveContext['parent'],
  ): Promise<void> {
    const isOwnParent = parent?.id === id;
    const isGroupWithItemsMoving =
      parent !== null &&
      level === 1 &&
      (await tx.expenseItem.count({ where: { parentId: id } })) > 0;
    if (isOwnParent || isGroupWithItemsMoving) {
      throw expenseItemConflictError({
        code: EApiErrorCode.ExpenseItemParentNotGroup,
        mentions: [],
      });
    }
  }

  private refuse(conflict: IExpenseItemConflict | null): void {
    if (conflict) {
      throw expenseItemConflictError(conflict);
    }
  }

  /**
   * Runs a save; a unique index that refuses it (two saves at once, E19) is answered as the check
   * before it would have: 5b for the code, 5b1 naming the item that has the name.
   */
  private async saving<T>(
    code: string,
    nameFold: string,
    selfId: string | null,
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.serializable(work);
    } catch (error) {
      const fields = uniqueViolationFields(error);
      if (fields.includes('code')) {
        throw this.codeTaken(code);
      }
      if (fields.includes('nameFold')) {
        await this.prisma.serializable((tx) => this.assertFree(tx, null, nameFold, selfId));
      }
      throw error;
    }
  }

  /** 5b (MSG-CHUNG-24). */
  private codeTaken(code: string): Error {
    return expenseItemConflictError({
      code: EApiErrorCode.ExpenseItemCodeTaken,
      mentions: [code],
    });
  }

  /** 5b, then 5b1: an inactive item with the name is named as such (QT-38 c). */
  private async assertFree(
    tx: Prisma.TransactionClient,
    code: string | null,
    nameFold: string,
    selfId: string | null,
  ): Promise<void> {
    const notSelf = selfId ? { id: { not: selfId } } : {};
    if (code !== null && (await tx.expenseItem.count({ where: { code, ...notSelf } })) > 0) {
      throw this.codeTaken(code);
    }
    const owner = await tx.expenseItem.findFirst({
      where: { nameFold, ...notSelf },
      select: { code: true, name: true, status: true },
    });
    if (owner) {
      throw expenseItemConflictError({
        code:
          owner.status === EExpenseItemStatus.Inactive
            ? EApiErrorCode.ExpenseItemNameTakenInactive
            : EApiErrorCode.ExpenseItemNameTaken,
        mentions: [owner.code, owner.name],
      });
    }
  }

  private async readSaveContext(
    tx: Prisma.TransactionClient,
    {
      parentId,
      suggestedAccountId,
    }: Pick<ISaveExpenseItemInput, 'parentId' | 'suggestedAccountId'>,
    current: ICurrentLinks,
  ): Promise<ISaveContext> {
    const parent = parentId
      ? await tx.expenseItem.findUnique({
          where: { id: parentId },
          select: { id: true, code: true, level: true, status: true },
        })
      : null;
    if (parentId && !parent) {
      throw new NotFoundException('Parent expense item not found');
    }
    const account = suggestedAccountId
      ? await tx.account.findUnique({
          where: { id: suggestedAccountId },
          select: { id: true, code: true, companyId: true, status: true },
        })
      : null;
    if (suggestedAccountId && !account) {
      throw new NotFoundException('Account not found');
    }
    return {
      parent,
      account: account && {
        id: account.id,
        code: account.code,
        isShared: account.companyId === null,
        isActive: account.status === CatalogStatus.ACTIVE,
        isKept: account.id === current.suggestedAccountId,
      },
      isParentKept: parent !== null && parent.id === current.parentId,
    };
  }
}
