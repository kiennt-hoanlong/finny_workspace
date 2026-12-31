import {
  composeFileLinkPrefix,
  composePermissionCode,
  composeRoleNoticeName,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  EPermissionAction,
  ERecordHistoryChange,
  IRecordHistoryEntry,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { displayCompanyName } from '../../common/rules/company-name';
import { escapeLikePattern } from '../../database/prisma-filters';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { composeAuditValueRows } from './audit-values.rules';
import { RecordHistoryQueryDto } from './dto/record-history-query.dto';
import {
  ACCOUNT_HISTORY_FIELDS,
  collectHistoryReferences,
  composeHistoryDraft,
  COMPANY_HISTORY_FIELDS,
  composeCodedName,
  composeHistoryRange,
  DEPARTMENT_HISTORY_FIELDS,
  EMPLOYEE_HISTORY_FIELDS,
  explodeHistoryLine,
  IHistoryField,
  IRawHistoryRow,
  resolveHistoryRows,
  toHistoryChange,
  toHistoryRows,
  TReferenceNames,
  valuesOf,
} from './record-history.rules';
import {
  composeComparison,
  composeLinkDrafts,
  composeMilestone,
  hideMilestoneValues,
  HISTORY_ACTION_LIST,
  IMilestoneLine,
  IRawComparisonRow,
  IRawMilestone,
  isFileLinkLine,
} from './record-milestone.rules';
import { explodeRoleLine, ROLE_HISTORY_FIELDS } from './role-history.rules';
import { composeAssignmentKeys, explodeUserLine, USER_HISTORY_FIELDS } from './user-history.rules';

/** A record whose history is its own lines, read field by field. */
interface IPlainSubject {
  objectType:
    | typeof EAuditObjectType.Company
    | typeof EAuditObjectType.Department
    | typeof EAuditObjectType.Employee
    | typeof EAuditObjectType.Account;
  id: string;
}

/** A user account, with the roles assigned to it and removed from it. */
interface IUserSubject {
  objectType: typeof EAuditObjectType.User;
  id: string;
  /**
   * The companies where the viewer holds the View cell of FIN-01, read for this very request: the
   * roles of the other ones are neither read nor counted (FIN-21 UC-03 step 1).
   */
  viewedCompanyIds: readonly string[];
}

/** A role, with the cells of its matrix. */
interface IRoleSubject {
  objectType: typeof EAuditObjectType.Role;
  id: ECompanyRole;
}

/**
 * A record of a kind that has no table of fields here, opened from the access log (FIN-21 UC-02
 * step 6): its own lines, each compared by the names the line stores its values under.
 */
interface IOtherSubject {
  objectType: Exclude<
    EAuditObjectType,
    IPlainSubject['objectType'] | IUserSubject['objectType'] | IRoleSubject['objectType']
  >;
  id: string;
}

/** The record a history is about. Its caller has checked that it may be seen. */
export type THistorySubject = IPlainSubject | IUserSubject | IRoleSubject | IOtherSubject;

/** Who reads the history: what decides the milestones whose values they see (UC-03 E3). */
export interface IHistoryViewer {
  userId: string;
  /** Where a line shared by every company is judged. */
  workingCompanyId: string | null;
  /**
   * Set when the history is opened from the access log: only the lines of these companies and the
   * shared ones are read (FIN-21 "Dòng nhật ký người xem được thấy").
   */
  lineCompanyIds?: readonly string[];
  /**
   * Set when the history is opened on the page of the record: the module whose View cell the
   * route asked for. Whoever may see the record sees the values of its lines of that module,
   * whatever company a line is written at; a line of another module still needs its own cell.
   */
  grantedModule?: EAuditModule;
}

const FIELDS: Record<IPlainSubject['objectType'], readonly IHistoryField[]> = {
  [EAuditObjectType.Company]: COMPANY_HISTORY_FIELDS,
  [EAuditObjectType.Department]: DEPARTMENT_HISTORY_FIELDS,
  [EAuditObjectType.Employee]: EMPLOYEE_HISTORY_FIELDS,
  [EAuditObjectType.Account]: ACCOUNT_HISTORY_FIELDS,
};

/** The viewer of a history opened on the page of a record, behind the View cell of `module`. */
export const composePageViewer = (
  { id, activeCompanyId }: { id: string; activeCompanyId: string | null },
  module: EAuditModule,
): IHistoryViewer => ({ userId: id, workingCompanyId: activeCompanyId, grantedModule: module });

const isPlain = (objectType: string): objectType is IPlainSubject['objectType'] =>
  objectType in FIELDS;

/** The lines of the record itself and of the records that are part of it. */
const recordLinesOf = (subject: THistorySubject): Prisma.AuditLogWhereInput => {
  const { objectType, id } = subject;
  const own = { objectType, objectId: id };
  switch (subject.objectType) {
    // A company's history also shows its evidence files (FIN-01 Bảng 3.8, QT-36c).
    case EAuditObjectType.Company:
      return {
        OR: [own, { objectType: EAuditObjectType.CompanyDualRoleEvidence, companyId: id }],
      };
    case EAuditObjectType.User:
      return {
        OR: [
          own,
          {
            objectType: EAuditObjectType.UserCompanyRole,
            objectId: { in: composeAssignmentKeys(id, subject.viewedCompanyIds) },
          },
        ],
      };
    case EAuditObjectType.Role:
      return {
        OR: [
          own,
          {
            objectType: EAuditObjectType.RolePermission,
            // Prisma leaves the underscore of a role code as it is, a wildcard of `LIKE`.
            objectId: { startsWith: escapeLikePattern(`${id}:`) },
          },
        ],
      };
    default:
      return own;
  }
};

/** With the lines of the files linked to the record (FIN-21 UC-03 step 1). */
const linesOf = (subject: THistorySubject): Prisma.AuditLogWhereInput => ({
  OR: [
    recordLinesOf(subject),
    {
      objectType: EAuditObjectType.FileLink,
      objectId: {
        startsWith: escapeLikePattern(composeFileLinkPrefix(subject.objectType, subject.id)),
      },
    },
  ],
});

const GENERIC_CHANGES: Readonly<Record<string, ERecordHistoryChange | undefined>> = {
  [EAuditAction.Create]: ERecordHistoryChange.Created,
  [EAuditAction.Delete]: ERecordHistoryChange.Deleted,
};

const toText = (value: string | number | boolean | null): string | boolean | null =>
  typeof value === 'number' ? String(value) : value;

/**
 * "Lịch sử thay đổi" of a record (FIN-01 QT-34 e, Bảng 3.8): read from the audit log, the only
 * source of what changed, newest first.
 */
@Injectable()
export class RecordHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: PiiCipherService,
    private readonly permissions: PermissionsService,
  ) {}

  /**
   * A record has few lines, and not every line is a milestone: every line in the range is read,
   * and the page is cut from the milestones.
   */
  async findPage(
    subject: THistorySubject,
    { page, limit, skip, from, to, upTo }: RecordHistoryQueryDto,
    viewer: IHistoryViewer,
  ): Promise<PaginatedResult<IRecordHistoryEntry>> {
    const lines = await this.prisma.auditLog.findMany({
      where: {
        AND: [
          linesOf(subject),
          viewer.lineCompanyIds
            ? { OR: [{ companyId: null }, { companyId: { in: [...viewer.lineCompanyIds] } }] }
            : {},
        ],
        // Whatever is no change of data stays in the access log (FIN-21 UC-03 step 1).
        action: { in: [...HISTORY_ACTION_LIST] },
        occurredAt: composeHistoryRange(from, to),
        // The milestones written since the first page was read are left out of the next ones.
        seq: upTo ? { lte: Number.parseInt(upTo, 10) } : undefined,
      },
      orderBy: { seq: 'desc' },
      select: {
        seq: true,
        occurredAt: true,
        action: true,
        module: true,
        companyId: true,
        objectType: true,
        objectId: true,
        before: true,
        after: true,
        actor: { select: { name: true } },
        runBy: true,
      },
    });
    const milestones = lines.flatMap(({ actor, runBy, ...line }) => {
      const milestone = this.toMilestone(subject, { ...line, actorName: actor?.name ?? runBy });
      return milestone ? [milestone] : [];
    });
    const shown = await this.hideUnreadable(milestones.slice(skip, skip + limit), viewer);
    const rows = shown.flatMap(({ changes, comparison }) => [...changes, ...(comparison ?? [])]);
    const { names, departmentNames } = await this.findNames(rows);
    const resolve = <T extends IRawHistoryRow>(raw: readonly T[]) =>
      resolveHistoryRows(raw, names, departmentNames);
    return new PaginatedResult(
      shown.map((milestone) => ({
        id: milestone.id,
        occurredAt: milestone.occurredAt,
        actorName: milestone.actorName,
        action: milestone.action,
        changes: resolve(milestone.changes).map(toHistoryChange),
        comparison:
          milestone.comparison &&
          resolve<IRawComparisonRow>(milestone.comparison).map((row) => ({
            ...toHistoryChange(row),
            isChanged: row.isChanged,
            key: row.key,
          })),
        isValueHidden: milestone.isValueHidden,
      })),
      milestones.length,
      { page, limit },
    );
  }

  /**
   * The name the newest line of the record itself kept, among the lines the viewer may read;
   * `undefined` when there is none, which is all that is told of a record out of their reach.
   */
  async findLastLabel(
    { objectType, objectId }: { objectType: EAuditObjectType; objectId: string },
    { lineCompanyIds }: IHistoryViewer,
  ): Promise<string | null | undefined> {
    const line = await this.prisma.auditLog.findFirst({
      where: {
        objectType,
        objectId,
        ...(lineCompanyIds
          ? { OR: [{ companyId: null }, { companyId: { in: [...lineCompanyIds] } }] }
          : {}),
      },
      orderBy: { seq: 'desc' },
      select: { objectLabel: true },
    });
    return line ? line.objectLabel : undefined;
  }

  private toMilestone(subject: THistorySubject, line: IMilestoneLine): IRawMilestone | null {
    if (isFileLinkLine(line)) {
      const rows = toHistoryRows(line, composeLinkDrafts(line));
      return composeMilestone(line, rows, composeComparison(line, rows));
    }
    const { objectType } = subject;
    const isOwn = line.objectType === objectType;
    const decrypt = (stored: string): string => this.cipher.decrypt(stored);
    if (objectType === EAuditObjectType.User) {
      const rows = explodeUserLine(line);
      return composeMilestone(
        line,
        rows,
        composeComparison(line, rows, isOwn ? USER_HISTORY_FIELDS : []),
      );
    }
    if (objectType === EAuditObjectType.Role) {
      const rows = explodeRoleLine(line);
      return composeMilestone(
        line,
        rows,
        composeComparison(line, rows, isOwn ? ROLE_HISTORY_FIELDS : []),
      );
    }
    if (isPlain(objectType)) {
      const rows = explodeHistoryLine(line, FIELDS[objectType], decrypt);
      return composeMilestone(
        line,
        rows,
        composeComparison(line, rows, isOwn ? FIELDS[objectType] : [], decrypt),
      );
    }
    return this.toOtherMilestone(line);
  }

  /** A line of a record without a table of fields: what it did, and its values under their keys. */
  private toOtherMilestone(line: IMilestoneLine): IRawMilestone | null {
    const rows = toHistoryRows(line, [
      composeHistoryDraft(GENERIC_CHANGES[line.action] ?? ERecordHistoryChange.Updated),
    ]);
    const sideOf = (side: unknown): Record<string, unknown> | null =>
      side === null || side === undefined ? null : valuesOf(side);
    const values = composeAuditValueRows(sideOf(line.before), sideOf(line.after), (stored) =>
      this.cipher.decrypt(stored),
    );
    const comparison =
      values?.map((row, index) => ({
        id: `${line.seq}-c${index}`,
        occurredAt: line.occurredAt.toISOString(),
        actorName: line.actorName,
        ...composeHistoryDraft(ERecordHistoryChange.Updated, {
          before: toText(row.before),
          after: toText(row.after),
        }),
        isChanged: row.isChanged,
        key: row.key,
      })) ?? null;
    return composeMilestone(line, rows, comparison);
  }

  /**
   * The values of a line show to whoever holds the View cell of its module at its company; a
   * shared line is judged at the working company (FIN-21 "Xem giá trị trước, giá trị sau"). The
   * cells are read for this very request.
   */
  private async hideUnreadable(
    milestones: IRawMilestone[],
    { userId, workingCompanyId, grantedModule, lineCompanyIds }: IHistoryViewer,
  ): Promise<IRawMilestone[]> {
    const modules = [
      ...new Set(
        milestones.flatMap(({ module }) => (module && module !== grantedModule ? [module] : [])),
      ),
    ];
    const readable = new Map<EAuditModule, ReadonlySet<string>>();
    for (const module of modules) {
      const held = await this.permissions.findCompaniesWithCell(
        this.prisma,
        [userId],
        composePermissionCode(module, EPermissionAction.View),
      );
      readable.set(module, held.get(userId) ?? new Set());
    }
    return milestones.map((milestone) => {
      const companyId = milestone.companyId ?? workingCompanyId;
      // A line of no module at all is open to whoever reads it from the access log (FIN-21 v2.51,
      // "Xem giá trị trước, giá trị sau"): a restore from a backup, for one.
      const isReadable =
        milestone.module === null
          ? milestone.isModuleless && lineCompanyIds !== undefined
          : milestone.module === grantedModule ||
            (companyId !== null && (readable.get(milestone.module)?.has(companyId) ?? false));
      return isReadable ? milestone : hideMilestoneValues(milestone);
    });
  }

  private async findNames(
    rows: IRawHistoryRow[],
  ): Promise<{ names: TReferenceNames; departmentNames: Map<string, string> }> {
    const ids = collectHistoryReferences(rows);
    const companies = await this.prisma.company.findMany({
      where: { id: { in: [...ids.COMPANY, ...ids.COMPANY_DISPLAY] } },
      select: { id: true, code: true, name: true, shortName: true },
    });
    const departments = await this.prisma.department.findMany({
      where: { id: { in: ids.DEPARTMENT } },
      select: { id: true, code: true, name: true },
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids.USER } },
      select: { id: true, name: true },
    });
    const employees = await this.prisma.employee.findMany({
      where: { id: { in: ids.EMPLOYEE } },
      select: { id: true, code: true, fullName: true },
    });
    const banks = await this.prisma.bank.findMany({
      where: { id: { in: ids.BANK } },
      select: { id: true, shortName: true },
    });
    const roles = await this.prisma.companyRoleDefinition.findMany({
      where: {
        code: { in: Object.values(ECompanyRole).filter((code) => ids.ROLE.includes(code)) },
      },
      select: { code: true, displayName: true },
    });
    const coded = (records: { id: string; code: string; name: string }[]) =>
      new Map(records.map(({ id, code, name }) => [id, composeCodedName(code, name)]));
    return {
      names: {
        COMPANY: coded(companies),
        COMPANY_DISPLAY: new Map(
          companies.map((company) => [company.id, displayCompanyName(company)]),
        ),
        DEPARTMENT: coded(departments),
        USER: new Map(users.map(({ id, name }) => [id, name])),
        EMPLOYEE: coded(employees.map(({ id, code, fullName }) => ({ id, code, name: fullName }))),
        BANK: new Map(banks.map(({ id, shortName }) => [id, shortName])),
        ROLE: new Map(
          roles.map(({ code, displayName }) => [code, composeRoleNoticeName(code, displayName)]),
        ),
      },
      departmentNames: new Map(departments.map(({ id, name }) => [id, name])),
    };
  }
}
