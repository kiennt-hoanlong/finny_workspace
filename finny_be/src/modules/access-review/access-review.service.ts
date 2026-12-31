import {
  EAuditAction,
  EAuditModule,
  EAuditScreen,
  EReviewAccountStatus,
  IAccessReviewFilters,
  IAccessReviewPrintout,
  IAccessReviewQuery,
  IAccessReviewRow,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { CashSourceStatus, EmployeeStatus, UserStatus } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { displayCompanyName } from '../../common/rules/company-name';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { composeScreenEntry } from '../audit-log/screen-entry';
import { CustodianNoticesService } from '../custodians/custodian-notices.service';
import { RoleCompanyAccessService } from '../roles/role-company-access.service';
import { findRoleNames } from '../roles/role-names';
import { RESIGNED_USER_WHERE } from '../users/active-user';
import { composeReviewRows, filterReviewRows } from './access-review.rules';

/**
 * "Rà soát quyền" (FIN-01 UC 4.12, sequence diagram 19): who holds which role at which company,
 * within the companies where the viewer holds the View cell of FIN-01, with the notes of step 3.
 * The rows are few (people times roles), so they are built and filtered in memory.
 */
@Injectable()
export class AccessReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: RoleCompanyAccessService,
    private readonly auditLog: AuditLogService,
    private readonly custodians: CustodianNoticesService,
  ) {}

  async findPage(
    user: IAuthUser,
    query: Required<Pick<IAccessReviewQuery, 'page' | 'limit'>> & IAccessReviewQuery,
  ): Promise<PaginatedResult<IAccessReviewRow>> {
    const rows = await this.findRows(user, query);
    const skip = (query.page - 1) * query.limit;
    return new PaginatedResult(rows.slice(skip, skip + query.limit), rows.length, query);
  }

  /** Step 2: the companies the viewer reviews and the nine roles. */
  async findFilters(user: IAuthUser): Promise<IAccessReviewFilters> {
    const [companies, names] = await Promise.all([
      this.access.findViewedCompanies(user.id),
      findRoleNames(this.prisma),
    ]);
    return {
      companies: companies.map((company) => ({
        id: company.id,
        name: displayCompanyName(company),
      })),
      roles: [...names].map(([role, name]) => ({ role, name })),
    };
  }

  /** Step 5: what a print shows, every row at once, as of the time it carries. */
  async findPrintout(user: IAuthUser, query: IAccessReviewQuery): Promise<IAccessReviewPrintout> {
    const printedAt = new Date().toISOString();
    return { printedAt, rows: await this.findRows(user, query) };
  }

  /** Step 5: a print is logged, with the filters it was made under. */
  async recordPrint(
    user: IAuthUser,
    query: IAccessReviewQuery,
    audit: IAuditContext,
  ): Promise<void> {
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(
        tx,
        audit,
        // "In", not "Xuất" (FIN-21, row 25): the after value names the print and its filters.
        composeScreenEntry(EAuditAction.Print, EAuditScreen.AccessReview, {
          module: EAuditModule.Fin01,
          companyId: user.activeCompanyId,
          after: {
            q: query.q ?? null,
            companyId: query.companyId ?? null,
            role: query.role ?? null,
            accountStatus: query.accountStatus ?? null,
            onlyAttention: query.onlyAttention === true,
          },
        }),
      ),
    );
  }

  /** Every row the search and the filters of step 2 keep, in order. */
  private async findRows(user: IAuthUser, query: IAccessReviewQuery): Promise<IAccessReviewRow[]> {
    const companies = await this.access.findViewedCompanies(user.id);
    const companyIds = companies.map(({ id }) => id);
    const [assignments, evidences, employees, roleNames] = await Promise.all([
      this.prisma.userCompanyRole.findMany({
        where: { companyId: { in: companyIds } },
        select: {
          userId: true,
          companyId: true,
          role: true,
          assignedAt: true,
          assignedBy: { select: { name: true } },
        },
      }),
      this.prisma.companyDualRoleEvidence.groupBy({
        by: ['companyId'],
        where: { companyId: { in: companyIds } },
        _max: { uploadedAt: true },
      }),
      this.prisma.employee.findMany({
        where: { companyId: { in: companyIds }, citizenId: null, status: EmployeeStatus.ACTIVE },
        orderBy: { code: 'asc' },
        select: { id: true, companyId: true, code: true, fullName: true },
      }),
      findRoleNames(this.prisma),
    ]);
    const userIds = [...new Set(assignments.map(({ userId }) => userId))];
    const [accounts, resigned, withCells] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          lastLoginAt: true,
          createdAt: true,
          _count: { select: { employees: true } },
        },
      }),
      this.prisma.user.findMany({
        where: { id: { in: userIds }, ...RESIGNED_USER_WHERE },
        select: { id: true },
      }),
      this.prisma.user.findMany({
        where: {
          id: { in: userIds },
          companyRoles: { some: { roleDefinition: { permissions: { some: {} } } } },
        },
        select: { id: true },
      }),
    ]);
    const withCellsIds = new Set(withCells.map(({ id }) => id));
    const resignedIds = new Set(resigned.map(({ id }) => id));
    const custodianships = await this.findCustodianships(companyIds);
    const newestEvidence = new Map(
      evidences.map(({ companyId, _max }) => [companyId, _max.uploadedAt]),
    );
    const rows = composeReviewRows({
      accounts: accounts.map((account) => ({
        id: account.id,
        name: account.name,
        status:
          account.status === UserStatus.LOCKED
            ? EReviewAccountStatus.Locked
            : EReviewAccountStatus.Active,
        isResigned: resignedIds.has(account.id),
        hasEmployeeRecord: account._count.employees > 0,
        hasPermissionCell: withCellsIds.has(account.id),
        lastSeenAt: account.lastLoginAt ?? account.createdAt,
      })),
      assignments: assignments.map(({ assignedBy, ...assignment }) => ({
        ...assignment,
        assignedByName: assignedBy?.name ?? null,
      })),
      companies: companies.map((company) => ({
        id: company.id,
        code: company.code,
        name: displayCompanyName(company),
        isDualRoleAllowed: company.allowDualRoles,
        newestEvidenceAt: newestEvidence.get(company.id) ?? null,
      })),
      employeesWithoutCitizenId: employees.map(({ id, companyId, code, fullName }) => ({
        id,
        companyId,
        label: `${code} ${fullName}`,
      })),
      custodianships,
      roleNames,
      now: new Date(),
    });
    return filterReviewRows(rows, query, new Map(accounts.map(({ id, email }) => [id, email])));
  }

  /** QT-36, QT-37.3 e: the cash sources in use, and whether their custodian may still keep them. */
  private async findCustodianships(companyIds: string[]) {
    const sources = await this.prisma.cashSource.findMany({
      where: { companyId: { in: companyIds }, status: CashSourceStatus.ACTIVE },
      orderBy: { code: 'asc' },
      select: { id: true, code: true, name: true, companyId: true, custodianUserId: true },
    });
    const rows = [];
    // One after the other: each check reads a few rows, the list is a handful of sources.
    for (const source of sources) {
      rows.push({
        sourceId: source.id,
        companyId: source.companyId,
        custodianUserId: source.custodianUserId,
        label: `${source.code} ${source.name}`,
        isEligible: await this.custodians.isEligible(
          this.prisma,
          source.custodianUserId,
          source.companyId,
        ),
      });
    }
    return rows;
  }
}
