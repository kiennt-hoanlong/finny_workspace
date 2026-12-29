import { EAuditObjectType, ECatalogStatus, EProjectStatus } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import {
  IVersionedRecord,
  readLoggedText,
  RecordVersionsService,
  TRecordNames,
  TWriteVerdict,
} from '../access-control/record-versions.service';
import { IRecordRemoval } from '../access-control/stale-record.service';
import { projectConflictError } from './project-errors';
import { loadProjectRow, loadSubItemRow } from './project-reads.service';
import { projectStatusChanged, subItemStatusChanged } from './project.rules';
import { toProjectFacts, toSubItemFacts, TProjectRow, TSubItemRow } from './project.view';

type TClient = Prisma.TransactionClient;

/** The project a route names, of the working company. */
export interface IProjectTarget {
  companyId: string;
  id: string;
}

/** The project and the sub item a route names, both of the working company. */
export interface ISubItemTarget {
  companyId: string;
  projectId: string;
  id: string;
}

const projectRecord = ({ companyId, id }: IProjectTarget) => ({
  objectType: EAuditObjectType.Project,
  objectId: id,
  companyId,
});

const subItemRecord = ({ companyId, id }: ISubItemTarget) => ({
  objectType: EAuditObjectType.ProjectSubItem,
  objectId: id,
  companyId,
});

const toVersioned = (row: TProjectRow): IVersionedRecord => ({
  ...projectRecord(row),
  names: [row.code],
  updatedAt: row.updatedAt,
});

const isLoggedObject = (value: Prisma.JsonValue | undefined): value is Prisma.JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const codeOf = (removal: IRecordRemoval): TRecordNames => [readLoggedText(removal, 'code')];

/** The code of a sub item in its own delete line, or in the one of its project, which lists it. */
const subItemCodeOf =
  (id: string) =>
  (removal: IRecordRemoval): TRecordNames => {
    const { subItems } = removal.values;
    if (!Array.isArray(subItems)) {
      return codeOf(removal);
    }
    const item = subItems.find((value) => isLoggedObject(value) && value.id === id);
    const code = isLoggedObject(item) ? item.code : undefined;
    return [typeof code === 'string' ? code : ''];
  };

/**
 * A project or a sub item changed or deleted since the page read it (FIN-01 mục 6 dòng 7), or moved
 * already (dòng 12). One of another company is not found, there or deleted (QT-57).
 */
@Injectable()
export class ProjectVersionsService {
  constructor(private readonly versions: RecordVersionsService) {}

  /** The project to write; one deleted since names who deleted it. */
  async findProject(
    tx: TClient,
    target: IProjectTarget,
    context: IAuditContext,
  ): Promise<TProjectRow> {
    const row = await loadProjectRow(tx, target.companyId, target.id);
    return row ?? this.refuseMissingProject(tx, target, context);
  }

  /** The project to delete; `null` when the caller has deleted it already. */
  async findProjectToDelete(
    tx: TClient,
    target: IProjectTarget,
    context: IAuditContext,
  ): Promise<TProjectRow | null> {
    const row = await loadProjectRow(tx, target.companyId, target.id);
    if (!row && !(await this.isProjectGone(tx, target, context, true))) {
      throw new NotFoundException('Project not found');
    }
    return row;
  }

  /** The sub item to write and its project; one that went with its project names who deleted that. */
  async findSubItem(
    tx: TClient,
    target: ISubItemTarget,
    context: IAuditContext,
  ): Promise<{ project: TProjectRow; row: TSubItemRow }> {
    const found = await this.loadSubItem(tx, target);
    return found ?? this.refuseMissingSubItem(tx, target, context);
  }

  /** The sub item to delete; `null` when the caller has deleted it, or its project, already. */
  async findSubItemToDelete(
    tx: TClient,
    target: ISubItemTarget,
    context: IAuditContext,
  ): Promise<TSubItemRow | null> {
    const found = await this.loadSubItem(tx, target);
    if (!found && !(await this.isSubItemGone(tx, target, context, true))) {
      throw new NotFoundException('Project sub item not found');
    }
    return found && found.row;
  }

  /** `isSameAsSent`: the project already holds what the edit sends. */
  assertProjectFresh(
    tx: TClient,
    row: TProjectRow,
    expectedUpdatedAt: string,
    context: IAuditContext,
    isSameAsSent = false,
  ): Promise<TWriteVerdict> {
    const record = toVersioned(row);
    return this.versions.assertFresh(tx, record, expectedUpdatedAt, context, isSameAsSent);
  }

  assertProjectMove(
    tx: TClient,
    row: TProjectRow,
    { from, to }: { from: EProjectStatus; to: EProjectStatus },
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<TWriteVerdict> {
    return this.versions.assertMove(tx, toVersioned(row), expectedUpdatedAt, context, {
      current: row.status,
      from,
      to,
      alreadyDone: () => projectConflictError(projectStatusChanged(toProjectFacts(row))),
    });
  }

  /** `isSameAsSent`: the sub item already holds what the edit sends. */
  assertSubItemFresh(
    tx: TClient,
    target: ISubItemTarget,
    { code, updatedAt }: TSubItemRow,
    expectedUpdatedAt: string,
    context: IAuditContext,
    isSameAsSent = false,
  ): Promise<TWriteVerdict> {
    const record = { ...subItemRecord(target), names: [code] as const, updatedAt };
    return this.versions.assertFresh(tx, record, expectedUpdatedAt, context, isSameAsSent);
  }

  assertSubItemMove(
    tx: TClient,
    target: ISubItemTarget,
    row: TSubItemRow,
    { from, to }: { from: ECatalogStatus; to: ECatalogStatus },
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<TWriteVerdict> {
    const { code, status, updatedAt } = row;
    const record = { ...subItemRecord(target), names: [code] as const, updatedAt };
    return this.versions.assertMove(tx, record, expectedUpdatedAt, context, {
      current: status,
      from,
      to,
      alreadyDone: () => projectConflictError(subItemStatusChanged(toSubItemFacts(row))),
    });
  }

  private async loadSubItem(
    tx: TClient,
    { companyId, projectId, id }: ISubItemTarget,
  ): Promise<{ project: TProjectRow; row: TSubItemRow } | null> {
    const project = await loadProjectRow(tx, companyId, projectId);
    const row = project && (await loadSubItemRow(tx, projectId, id));
    return row && { project, row };
  }

  private async refuseMissingProject(
    tx: TClient,
    target: IProjectTarget,
    context: IAuditContext,
  ): Promise<never> {
    await this.isProjectGone(tx, target, context, false);
    throw new NotFoundException('Project not found');
  }

  private async refuseMissingSubItem(
    tx: TClient,
    target: ISubItemTarget,
    context: IAuditContext,
  ): Promise<never> {
    await this.isSubItemGone(tx, target, context, false);
    throw new NotFoundException('Project sub item not found');
  }

  /** Whether the caller deleted it and does so again; refused when it is gone for anything else. */
  private async isProjectGone(
    tx: TClient,
    target: IProjectTarget,
    context: IAuditContext,
    isDelete: boolean,
  ): Promise<boolean> {
    const settled = await this.versions.settleMissing(tx, projectRecord(target), context, {
      isDelete,
      namesOf: codeOf,
    });
    return settled !== null;
  }

  private async isSubItemGone(
    tx: TClient,
    target: ISubItemTarget,
    context: IAuditContext,
    isDelete: boolean,
  ): Promise<boolean> {
    const { companyId, projectId, id } = target;
    const settled = await this.versions.settleMissing(tx, subItemRecord(target), context, {
      isDelete,
      namesOf: subItemCodeOf(id),
      goneWith: {
        ...projectRecord({ companyId, id: projectId }),
        match: { before: { path: ['subItems'], array_contains: [{ id }] } },
      },
    });
    return settled !== null;
  }
}
