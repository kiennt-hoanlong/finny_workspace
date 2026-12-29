import { isDeepStrictEqual } from 'node:util';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EProjectStatus,
  IProject,
  ISaveProjectInput,
  IUpdateProjectInput,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { uniqueViolationFields } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { lockRow, TReadBooks, writeBehindRowLock } from '../../database/row-lock';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { CatalogueUsageService } from '../journal/catalogue-usage.service';
import { projectConflictError, refuseProjectChange } from './project-errors';
import {
  isCustomerSelectable,
  isManagerSelectable,
  ProjectReadsService,
} from './project-reads.service';
import { ProjectVersionsService } from './project-versions.service';
import {
  findProjectClosedLock,
  findProjectCodeLock,
  findProjectSaveConflict,
  findTextFieldConflict,
  isChoiceKept,
  isCustomerCleared,
  projectCustomerRequired,
} from './project.rules';
import { toCustomerView, TProjectRow, toProjectFacts } from './project.view';

type TClient = Prisma.TransactionClient;

/** A line of the audit log about a project or one of its sub items. */
export const composeProjectEntry = (
  action: EAuditAction,
  objectType: typeof EAuditObjectType.Project | typeof EAuditObjectType.ProjectSubItem,
  target: { id: string; companyId: string },
  before: object | null,
  after: object | null,
): IAuditEntry => ({
  action,
  module: EAuditModule.Fin02,
  objectType,
  objectId: target.id,
  companyId: target.companyId,
  before: before && { ...before },
  after: after && { ...after },
});

/** The values a log line keeps of a project. Dates are `YYYY-MM-DD`. */
export const projectValuesOf = (
  input: ISaveProjectInput & { status: EProjectStatus },
): Record<string, unknown> => ({
  code: input.code,
  name: input.name,
  customerPartnerId: input.customerPartnerId,
  managerUserId: input.managerUserId,
  startDate: input.startDate,
  endDate: input.endDate,
  status: input.status,
});

const inputOfRow = (row: TProjectRow): ISaveProjectInput => ({
  code: row.code,
  name: row.name,
  customerPartnerId: row.customerPartnerId,
  managerUserId: row.managerUserId,
  startDate: row.startDate && fromDateColumn(row.startDate),
  endDate: row.endDate && fromDateColumn(row.endDate),
});

export const projectValuesOfRow = (row: TProjectRow): Record<string, unknown> =>
  projectValuesOf({ ...inputOfRow(row), status: row.status });

/** 3c and mục 2.3 dòng 15 for a project sent around the form. */
const PROJECT_TEXT_CODES = {
  required: EApiErrorCode.ProjectFieldRequired,
  invalidCode: EApiErrorCode.ProjectCodeInvalid,
};

/** What the save stores: absent ids and dates are "none". */
const normalise = (input: ISaveProjectInput): ISaveProjectInput => ({
  code: input.code,
  name: input.name,
  customerPartnerId: input.customerPartnerId ?? null,
  managerUserId: input.managerUserId ?? null,
  startDate: input.startDate ?? null,
  endDate: input.endDate ?? null,
});

const toColumns = (input: ISaveProjectInput) => ({
  code: input.code,
  name: input.name,
  customerPartnerId: input.customerPartnerId,
  managerUserId: input.managerUserId,
  startDate: input.startDate === null ? null : toDateColumn(input.startDate),
  endDate: input.endDate === null ? null : toDateColumn(input.endDate),
});

/**
 * The form sends back the customer it shows. For one merged since that is the partner kept (Bảng 4.15
 * dòng 4), which is no change: the project keeps the partner it has, and so does the log.
 */
const keepMergedCustomer = (input: ISaveProjectInput, row: TProjectRow): ISaveProjectInput =>
  input.customerPartnerId !== null && input.customerPartnerId === toCustomerView(row)?.id
    ? { ...input, customerPartnerId: row.customerPartnerId }
    : input;

/** The customer and manager the project has before the save: none for a new one. */
interface ICurrentPicks {
  customerPartnerId: string | null;
  managerUserId: string | null;
}

const NO_PICKS: ICurrentPicks = { customerPartnerId: null, managerUserId: null };

/**
 * "Thêm dự án" (4.15 bước 2, 3) and "Sửa" (luồng sửa) of the working company. The unique index
 * on `(companyId, code)` settles two saves of one code at once (3a, E18).
 */
@Injectable()
export class ProjectWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly reads: ProjectReadsService,
    private readonly usage: CatalogueUsageService,
    private readonly versions: ProjectVersionsService,
  ) {}

  /** The project starts in progress (Bảng 4.15 dòng 8). */
  async create(
    user: IAuthUser,
    sent: ISaveProjectInput,
    context: IAuditContext,
  ): Promise<IProject> {
    const companyId = workingCompanyOf(user);
    const input = normalise(sent);
    refuseProjectChange(findTextFieldConflict(input, PROJECT_TEXT_CODES));
    const add = async (tx: TClient): Promise<string> => {
      await this.assertChecks(tx, companyId, input, null, NO_PICKS);
      const created = await tx.project.create({
        data: { companyId, ...toColumns(input), status: EProjectStatus.InProgress },
        select: { id: true },
      });
      await this.auditLog.record(
        tx,
        context,
        composeProjectEntry(
          EAuditAction.Create,
          EAuditObjectType.Project,
          { id: created.id, companyId },
          null,
          projectValuesOf({ ...input, status: EProjectStatus.InProgress }),
        ),
      );
      return created.id;
    };
    const id = await this.saving(input.code, () => this.prisma.serializable(add));
    return this.reads.findProject(companyId, id);
  }

  /**
   * Luồng sửa: the status stays; a closed project changes its name only (hạng mục con bước 4). A
   * save sent again by whoever made it writes nothing (FIN-01 mục 6 dòng 7).
   */
  async update(
    user: IAuthUser,
    id: string,
    { expectedUpdatedAt, ...sent }: IUpdateProjectInput,
    context: IAuditContext,
  ): Promise<IProject> {
    const companyId = workingCompanyOf(user);
    const typed = normalise(sent);
    refuseProjectChange(findTextFieldConflict(typed, PROJECT_TEXT_CODES));
    const save = async (
      tx: TClient,
      askTheBooks: (row: TProjectRow) => Promise<void>,
    ): Promise<void> => {
      const row = await this.versions.findProject(tx, { companyId, id }, context);
      const input = keepMergedCustomer(typed, row);
      const before = projectValuesOfRow(row);
      const after = projectValuesOf({ ...input, status: row.status });
      const verdict = await this.versions.assertProjectFresh(
        tx,
        row,
        expectedUpdatedAt,
        context,
        isDeepStrictEqual(before, after),
      );
      if (verdict === 'repeat') {
        return;
      }
      refuseProjectChange(findProjectClosedLock(row.status, inputOfRow(row), input));
      refuseProjectChange(findProjectCodeLock(toProjectFacts(row), input.code));
      await this.assertChecks(tx, companyId, input, id, row);
      await askTheBooks(row);
      await tx.project.update({ where: { id }, data: toColumns(input) });
      await this.auditLog.record(
        tx,
        context,
        composeProjectEntry(
          EAuditAction.Update,
          EAuditObjectType.Project,
          { id, companyId },
          before,
          after,
        ),
      );
    };
    await this.saving(typed.code, () =>
      typed.customerPartnerId === null
        ? writeBehindRowLock(this.prisma, (tx, readBooks) =>
            save(tx, (row) => this.assertMayClearCustomer(tx, readBooks, row)),
          )
        : // With a customer the books have nothing to say.
          this.prisma.serializable((tx) => save(tx, () => Promise.resolve())),
    );
    return this.reads.findProject(companyId, id);
  }

  /**
   * Bảng 4.15 dòng 4: read outside `tx`, behind the lock of the project (`writeBehindRowLock`). A
   * line being written holds the project by its foreign key. A posting that read the project and has
   * not written its line yet does not: FIN-13 locks no project.
   */
  private async assertMayClearCustomer(
    tx: TClient,
    readBooks: TReadBooks,
    { id, code, customerPartnerId }: TProjectRow,
  ): Promise<void> {
    if (!isCustomerCleared(customerPartnerId, null)) {
      return;
    }
    await lockRow(tx, 'projects', id);
    if (await readBooks((books) => this.usage.hasLiveEntry(books, { projectId: id }))) {
      throw projectConflictError(projectCustomerRequired({ code }));
    }
  }

  /** In the order of the flowchart: 3a, then 3b, then the pickers. 3c is the DTO's. */
  private async assertChecks(
    tx: TClient,
    companyId: string,
    input: ISaveProjectInput,
    selfId: string | null,
    current: ICurrentPicks,
  ): Promise<void> {
    const taken = await tx.project.count({
      where: { companyId, code: input.code, ...(selfId ? { id: { not: selfId } } : {}) },
    });
    if (taken > 0) {
      throw projectConflictError({ code: EApiErrorCode.ProjectCodeTaken, mentions: [input.code] });
    }
    const { customerPartnerId, managerUserId } = input;
    const isCustomerKept = isChoiceKept(customerPartnerId, current.customerPartnerId);
    const isManagerKept = isChoiceKept(managerUserId, current.managerUserId);
    refuseProjectChange(
      findProjectSaveConflict({
        startDate: input.startDate,
        endDate: input.endDate,
        customer: {
          isKept: isCustomerKept,
          isSelectable:
            customerPartnerId !== null &&
            !isCustomerKept &&
            (await isCustomerSelectable(tx, customerPartnerId)),
        },
        manager: {
          isKept: isManagerKept,
          isSelectable:
            managerUserId !== null &&
            !isManagerKept &&
            (await isManagerSelectable(tx, companyId, managerUserId)),
        },
      }),
    );
  }

  /** A save the unique index refuses (two at once, E18) is answered as 3a would have. */
  private async saving<T>(code: string, write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (uniqueViolationFields(error).includes('code')) {
        throw projectConflictError({ code: EApiErrorCode.ProjectCodeTaken, mentions: [code] });
      }
      throw error;
    }
  }
}
