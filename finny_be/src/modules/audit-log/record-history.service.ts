import {
  composeRoleNoticeName,
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  IRecordHistoryEntry,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { displayCompanyName } from '../../common/rules/company-name';
import { escapeLikePattern } from '../../database/prisma-filters';
import { PrismaService } from '../../database/prisma.service';
import { RecordHistoryQueryDto } from './dto/record-history-query.dto';
import {
  ACCOUNT_HISTORY_FIELDS,
  collectHistoryReferences,
  COMPANY_HISTORY_FIELDS,
  composeCodedName,
  composeHistoryRange,
  DEPARTMENT_HISTORY_FIELDS,
  EMPLOYEE_HISTORY_FIELDS,
  explodeHistoryLine,
  IHistoryField,
  IHistoryLine,
  IRawHistoryRow,
  resolveHistoryRows,
  TReferenceNames,
} from './record-history.rules';
import { explodeRoleLine } from './role-history.rules';
import { composeAssignmentKeys, explodeUserLine } from './user-history.rules';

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

/** The record a history is about. Its caller has checked the record exists and may be seen. */
export type THistorySubject = IPlainSubject | IUserSubject | IRoleSubject;

const FIELDS: Record<IPlainSubject['objectType'], readonly IHistoryField[]> = {
  [EAuditObjectType.Company]: COMPANY_HISTORY_FIELDS,
  [EAuditObjectType.Department]: DEPARTMENT_HISTORY_FIELDS,
  [EAuditObjectType.Employee]: EMPLOYEE_HISTORY_FIELDS,
  [EAuditObjectType.Account]: ACCOUNT_HISTORY_FIELDS,
};

/** Refused attempts and temporary locks are not changes (FIN-21 UC-03 step 1). */
const NOT_CHANGES = [EAuditAction.Rejected, EAuditAction.TempLock];

const linesOf = (subject: THistorySubject): Prisma.AuditLogWhereInput => {
  const { objectType, id } = subject;
  const own = { objectType, objectId: id };
  switch (objectType) {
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

/**
 * "Lịch sử thay đổi" of a record (FIN-01 QT-34 e, Bảng 3.8): read from the audit log, the only
 * source of what changed, newest first.
 */
@Injectable()
export class RecordHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: PiiCipherService,
  ) {}

  /**
   * A record has few lines, and one line can give several rows: every line in the range is read,
   * and the page is cut from the rows.
   */
  async findPage(
    subject: THistorySubject,
    { page, limit, skip, from, to, upTo }: RecordHistoryQueryDto,
  ): Promise<PaginatedResult<IRecordHistoryEntry>> {
    const lines = await this.prisma.auditLog.findMany({
      where: {
        ...linesOf(subject),
        action: { notIn: NOT_CHANGES },
        occurredAt: composeHistoryRange(from, to),
        // The first row of an answer is the first of its line: the lines tell the rows apart.
        seq: upTo ? { lte: Number.parseInt(upTo, 10) } : undefined,
      },
      orderBy: { seq: 'desc' },
      select: {
        seq: true,
        occurredAt: true,
        action: true,
        objectType: true,
        objectId: true,
        before: true,
        after: true,
        actor: { select: { name: true } },
        runBy: true,
      },
    });
    const rows = lines.flatMap(({ actor, runBy, ...line }) =>
      this.explode(subject, { ...line, actorName: actor?.name ?? runBy }),
    );
    const shown = rows.slice(skip, skip + limit);
    const { names, departmentNames } = await this.findNames(shown);
    return new PaginatedResult(resolveHistoryRows(shown, names, departmentNames), rows.length, {
      page,
      limit,
    });
  }

  private explode({ objectType }: THistorySubject, line: IHistoryLine): IRawHistoryRow[] {
    switch (objectType) {
      case EAuditObjectType.User:
        return explodeUserLine(line);
      case EAuditObjectType.Role:
        return explodeRoleLine(line);
      default:
        return explodeHistoryLine(line, FIELDS[objectType], (stored) =>
          this.cipher.decrypt(stored),
        );
    }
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
