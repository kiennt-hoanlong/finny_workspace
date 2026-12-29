import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECatalogStatus,
  EProjectSubItemStatus,
  foldSearchText,
  IProjectSubItem,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isForeignKeyViolation, uniqueViolationFields } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { projectConflictError, refuseProjectChange } from './project-errors';
import { findProjectRow, ProjectReadsService } from './project-reads.service';
import { ISubItemTarget, ProjectVersionsService } from './project-versions.service';
import { composeProjectEntry } from './project-writes.service';
import {
  findCostTypeConflict,
  findTextFieldConflict,
  findSubItemCodeLock,
  findSubItemDeactivateConflict,
  findSubItemDeleteConflict,
  findSubItemEditConflict,
  findSubItemHostConflict,
  findSubItemReactivateConflict,
  IProjectConflict,
} from './project.rules';
import {
  COST_TYPE_SELECT,
  TCostTypeRow,
  toCostTypeFacts,
  toProjectFacts,
  toSubItemFacts,
  TProjectRow,
  TSubItemRow,
} from './project.view';

type TClient = Prisma.TransactionClient;

/** What a save of a sub item sends; no cost type is answered by 1e. */
export interface ISubItemSaveInput {
  code: string;
  name: string;
  costTypeId?: string | null;
}

export interface ISubItemUpdateInput extends ISubItemSaveInput {
  expectedUpdatedAt: string;
}

const subItemValuesOf = (row: {
  code: string;
  name: string;
  costTypeId: string;
  status: EProjectSubItemStatus;
}) => ({ code: row.code, name: row.name, costTypeId: row.costTypeId, status: row.status });

/** Hạng mục con 3c and mục 2.3 dòng 15 for a sub item sent around the form. */
const SUB_ITEM_TEXT_CODES = {
  required: EApiErrorCode.ProjectSubItemFieldRequired,
  invalidCode: EApiErrorCode.ProjectSubItemCodeInvalid,
};

/**
 * "Luồng khai hạng mục con" (UC 4.15) of a project of the working company. Each write reads the
 * project in its serializable transaction, so a project closed at the same time never gets a new
 * sub item (E20); the unique indexes settle two saves of one code or name at once (1a, 1b, E19).
 */
@Injectable()
export class ProjectSubItemsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly reads: ProjectReadsService,
    private readonly versions: ProjectVersionsService,
  ) {}

  /** Bước 1: 1c, 1d, then 1a, 1b, then 1e, 1h, 1f; saved in use. */
  async create(
    user: IAuthUser,
    projectId: string,
    input: ISubItemSaveInput,
    context: IAuditContext,
  ): Promise<IProjectSubItem> {
    refuseProjectChange(findTextFieldConflict(input, SUB_ITEM_TEXT_CODES));
    const companyId = workingCompanyOf(user);
    const nameFold = foldSearchText(input.name);
    const id = await this.saving(
      { companyId, projectId },
      null,
      input.code,
      nameFold,
      async (tx) => {
        const project = await findProjectRow(tx, companyId, projectId);
        refuseProjectChange(findSubItemHostConflict(toProjectFacts(project)));
        await assertFree(tx, project, input.code, nameFold, null);
        const costType = await readCostType(tx, input.costTypeId, null);
        const after = {
          code: input.code,
          name: input.name,
          costTypeId: costType.id,
          status: ECatalogStatus.Active,
        };
        const created = await tx.projectSubItem.create({
          data: { projectId, nameFold, ...after },
          select: { id: true },
        });
        const createdTarget = { companyId, projectId, id: created.id };
        await this.record(tx, EAuditAction.Create, createdTarget, null, after, context);
        return created.id;
      },
    );
    return this.reads.findSubItem(projectId, id);
  }

  /**
   * Bước 2: as bước 1, the code locked once used, and 1f only for a cost type chosen now (1g). A
   * save sent again by whoever made it writes nothing (FIN-01 mục 6 dòng 7).
   */
  async update(
    user: IAuthUser,
    projectId: string,
    id: string,
    input: ISubItemUpdateInput,
    context: IAuditContext,
  ): Promise<IProjectSubItem> {
    refuseProjectChange(findTextFieldConflict(input, SUB_ITEM_TEXT_CODES));
    const target = { companyId: workingCompanyOf(user), projectId, id };
    const nameFold = foldSearchText(input.name);
    await this.saving(target, id, input.code, nameFold, async (tx) => {
      const { project, row } = await this.versions.findSubItem(tx, target, context);
      const isSameAsSent =
        input.code === row.code && input.name === row.name && input.costTypeId === row.costTypeId;
      const verdict = await this.versions.assertSubItemFresh(
        tx,
        target,
        row,
        input.expectedUpdatedAt,
        context,
        isSameAsSent,
      );
      if (verdict === 'repeat') {
        return;
      }
      refuseProjectChange(findSubItemEditConflict(toProjectFacts(project), row, input));
      refuseProjectChange(findSubItemCodeLock(toSubItemFacts(row), input.code));
      await assertFree(tx, project, input.code, nameFold, id);
      const costType = await readCostType(tx, input.costTypeId, row.costTypeId);
      const after = {
        code: input.code,
        name: input.name,
        costTypeId: costType.id,
        status: row.status,
      };
      await tx.projectSubItem.update({ where: { id }, data: { ...after, nameFold } });
      await this.record(tx, EAuditAction.Update, target, subItemValuesOf(row), after, context);
    });
    return this.reads.findSubItem(projectId, id);
  }

  /** Bước 3: "Ngừng dùng". */
  deactivate(
    user: IAuthUser,
    projectId: string,
    id: string,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<IProjectSubItem> {
    const target = { companyId: workingCompanyOf(user), projectId, id };
    const step = { from: ECatalogStatus.Active, to: ECatalogStatus.Inactive };
    return this.move(target, step, expectedUpdatedAt, context, (row) =>
      findSubItemDeactivateConflict(toSubItemFacts(row)),
    );
  }

  /** Bước 4: "Dùng lại", only under a project in progress (1c). */
  reactivate(
    user: IAuthUser,
    projectId: string,
    id: string,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<IProjectSubItem> {
    const target = { companyId: workingCompanyOf(user), projectId, id };
    const step = { from: ECatalogStatus.Inactive, to: ECatalogStatus.Active };
    return this.move(target, step, expectedUpdatedAt, context, (row, project) =>
      findSubItemReactivateConflict(toSubItemFacts(row), toProjectFacts(project)),
    );
  }

  /** Bước 3: "Xóa" an unused sub item; a journal line written in between is settled by its key. */
  async remove(
    user: IAuthUser,
    projectId: string,
    id: string,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<void> {
    const target = { companyId: workingCompanyOf(user), projectId, id };
    try {
      await this.prisma.serializable(async (tx) => {
        const row = await this.versions.findSubItemToDelete(tx, target, context);
        if (!row) {
          return;
        }
        await this.versions.assertSubItemFresh(tx, target, row, expectedUpdatedAt, context);
        refuseProjectChange(findSubItemDeleteConflict(toSubItemFacts(row)));
        await tx.projectSubItem.delete({ where: { id } });
        await this.record(tx, EAuditAction.Delete, target, subItemValuesOf(row), null, context);
      });
    } catch (error) {
      if (isForeignKeyViolation(error, 'journal_entry_lines_projectItemId')) {
        throw projectConflictError({ code: EApiErrorCode.ProjectSubItemInUse, mentions: [] });
      }
      throw error;
    }
  }

  /** Made on the version the caller read; a second click finds it done (FIN-01 mục 6 dòng 12). */
  private async move(
    target: ISubItemTarget,
    step: { from: EProjectSubItemStatus; to: EProjectSubItemStatus },
    expectedUpdatedAt: string,
    context: IAuditContext,
    findConflict: (row: TSubItemRow, project: TProjectRow) => IProjectConflict | null,
  ): Promise<IProjectSubItem> {
    await this.prisma.serializable(async (tx) => {
      const { project, row } = await this.versions.findSubItem(tx, target, context);
      const verdict = await this.versions.assertSubItemMove(
        tx,
        target,
        row,
        step,
        expectedUpdatedAt,
        context,
      );
      if (verdict === 'repeat') {
        return;
      }
      refuseProjectChange(findConflict(row, project));
      await tx.projectSubItem.update({ where: { id: target.id }, data: { status: step.to } });
      const [before, after] = [{ status: step.from }, { status: step.to }];
      await this.record(tx, EAuditAction.Update, target, before, after, context);
    });
    return this.reads.findSubItem(target.projectId, target.id);
  }

  private record(
    tx: TClient,
    action: EAuditAction,
    target: ISubItemTarget,
    before: object | null,
    after: object | null,
    context: IAuditContext,
  ): Promise<void> {
    return this.auditLog.record(
      tx,
      context,
      composeProjectEntry(
        action,
        EAuditObjectType.ProjectSubItem,
        { id: target.id, companyId: target.companyId },
        before,
        after,
      ),
    );
  }

  /**
   * Runs a save; a unique index that refuses it (two saves at once, E19) is answered as the check
   * before it would have: 1a for the code, 1b naming the sub item that has the name.
   */
  private async saving<T>(
    target: Omit<ISubItemTarget, 'id'>,
    selfId: string | null,
    code: string,
    nameFold: string,
    work: (tx: TClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.serializable(work);
    } catch (error) {
      const fields = uniqueViolationFields(error);
      if (fields.includes('code') || fields.includes('nameFold')) {
        await this.prisma.serializable(async (tx) => {
          const project = await findProjectRow(tx, target.companyId, target.projectId);
          await assertFree(tx, project, code, nameFold, selfId);
        });
      }
      throw error;
    }
  }
}

/** 1a (QT-57 c), then 1b (QT-38 c): a stopped sub item of the project counts too. */
const assertFree = async (
  tx: TClient,
  project: TProjectRow,
  code: string,
  nameFold: string,
  selfId: string | null,
): Promise<void> => {
  const notSelf = selfId ? { id: { not: selfId } } : {};
  const projectId = project.id;
  if ((await tx.projectSubItem.count({ where: { projectId, code, ...notSelf } })) > 0) {
    throw projectConflictError({
      code: EApiErrorCode.ProjectSubItemCodeTaken,
      mentions: [project.code],
    });
  }
  const owner = await tx.projectSubItem.findFirst({
    where: { projectId, nameFold, ...notSelf },
    select: { name: true },
  });
  if (owner) {
    throw projectConflictError({
      code: EApiErrorCode.ProjectSubItemNameTaken,
      mentions: [owner.name, project.code],
    });
  }
};

/**
 * The cost type sent, checked by 1e, 1h, 1f; an id that names no expense item is not found.
 * `keptId`: the one the sub item has, which 1f leaves alone (1g).
 */
const readCostType = async (
  tx: TClient,
  costTypeId: string | null | undefined,
  keptId: string | null,
): Promise<TCostTypeRow> => {
  const row = costTypeId
    ? await tx.expenseItem.findUnique({ where: { id: costTypeId }, select: COST_TYPE_SELECT })
    : null;
  if (costTypeId && !row) {
    throw new NotFoundException('Cost type not found');
  }
  const found = findCostTypeConflict(row && toCostTypeFacts(row), costTypeId !== keptId);
  if (found || !row) {
    throw projectConflictError(
      found ?? { code: EApiErrorCode.ProjectSubItemCostTypeRequired, mentions: [] },
    );
  }
  return row;
};
