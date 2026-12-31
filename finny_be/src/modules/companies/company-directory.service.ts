import {
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  ECompanyStatus,
  EPermissionAction,
  hasPermission,
  ICodedRef,
  ICompanyCreateOptions,
  ICompanyDeactivationPreview,
  ICompanyDetail,
  ICompanyEditOptions,
  ICompanyListActions,
  ICompanyListItem,
  IPersonOption,
  IRecordHistoryEntry,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { LockStatus, Prisma, UserStatus } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import {
  calendarDateOf,
  calendarDateOfColumn,
  columnOfCalendarDate,
} from '../../common/rules/calendar';
import { collectSubtree } from '../../common/rules/tree';
import { escapeLikePattern } from '../../database/prisma-filters';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { RecordHistoryQueryDto } from '../audit-log/dto/record-history-query.dto';
import { composePageViewer, RecordHistoryService } from '../audit-log/record-history.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { SessionsService } from '../sessions/sessions.service';
import { ACTIVE_USER_WHERE, notLeavingWhere } from '../users/active-user';
import { computeCompanyActions, IRoleHolding, mayChangeCompanies } from './company.rules';
import {
  CODED_REF_SELECT,
  COMPANY_DETAIL_SELECT,
  COMPANY_LIST_SELECT,
  ROLE_HOLDING_SELECT,
  toCompanyDetail,
  toCompanyListItem,
  toRoleHolding,
} from './company.view';
import { CompanyListQueryDto } from './dto/company-list-query.dto';

/** The filter "Thiếu tệp" (Bảng 3.8): dual roles allowed, no evidence file (QT-36c a). */
const EVIDENCE_MISSING_WHERE = {
  allowDualRoles: true,
  dualRoleEvidences: { none: {} },
} as const satisfies Prisma.CompanyWhereInput;

interface ICompanyViewer {
  groupCells: string[];
  isWorkingCompanyActive: boolean;
}

/**
 * What "Pháp nhân" shows (FIN-01 UC 4.6, Bảng 3.8): every company, to anyone with View of FIN-01
 * (QT-16.2 d), and what the caller may do with each.
 */
@Injectable()
export class CompanyDirectoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly sessions: SessionsService,
    private readonly history: RecordHistoryService,
  ) {}

  async findPage({
    page,
    limit,
    skip,
    q,
    status,
    evidenceMissing,
  }: CompanyListQueryDto): Promise<PaginatedResult<ICompanyListItem>> {
    const term = q?.trim();
    const where: Prisma.CompanyWhereInput = {
      ...(term ? { id: { in: await this.findMatchingIds(term) } } : {}),
      status,
      ...(evidenceMissing ? EVIDENCE_MISSING_WHERE : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.company.findMany({
        where,
        orderBy: { code: 'asc' },
        skip,
        take: limit,
        select: COMPANY_LIST_SELECT,
      }),
      this.prisma.company.count({ where }),
    ]);
    const holdings = await this.findRoleHoldings(
      rows.filter(({ allowDualRoles }) => allowDualRoles).map(({ id }) => id),
    );
    return new PaginatedResult(
      rows.map((row) => toCompanyListItem(row, holdings.get(row.id) ?? [])),
      total,
      { page, limit },
    );
  }

  async findListActions(user: IAuthUser): Promise<ICompanyListActions> {
    const { groupCells, isWorkingCompanyActive } = await this.describe(user);
    return {
      canCreate: mayChangeCompanies(groupCells, isWorkingCompanyActive, EPermissionAction.Create),
    };
  }

  /**
   * The Add dialog: any active company may be the parent (QT-15 b), any active user the legal
   * representative (QT-38 f). No chief accountant: nobody holds that role at a new company.
   */
  async findCreateOptions(): Promise<ICompanyCreateOptions> {
    return {
      parentCompanies: await this.findActiveCompanies(new Set()),
      legalRepresentatives: await this.withCurrent(await this.findActivePeople(), null),
    };
  }

  async findOne(user: IAuthUser, id: string): Promise<ICompanyDetail> {
    const [row, viewer] = await Promise.all([
      this.prisma.company.findUnique({ where: { id }, select: COMPANY_DETAIL_SELECT }),
      this.describe(user),
    ]);
    if (!row) {
      throw new NotFoundException('Company not found');
    }
    return toCompanyDetail(
      row,
      computeCompanyActions({
        ...viewer,
        status: row.status,
        isRoot: row.parentCompanyId === null,
        isDualRoleAllowed: row.allowDualRoles,
      }),
    );
  }

  /**
   * The Edit dialog. The parent is chosen among active companies that are neither this one nor
   * below it (QT-15 c), none for the root. The legal representative is any active user, the chief
   * accountant one who holds that role at this company (S1d), neither with a last working day here
   * (QT-43.7 b). The person a field names now stays offered, marked when locked (S1d, QT-38 d).
   */
  async findEditOptions(id: string): Promise<ICompanyEditOptions> {
    const company = await this.prisma.company.findUnique({
      where: { id },
      select: { parentCompanyId: true, chiefAccountantId: true, legalRepId: true },
    });
    if (!company) {
      throw new NotFoundException('Company not found');
    }
    const companies = await this.prisma.company.findMany({
      select: { id: true, parentCompanyId: true },
    });
    const below = collectSubtree(
      id,
      new Map(companies.map((row) => [row.id, row.parentCompanyId])),
    );
    const [people, chiefAccountants] = await Promise.all([
      this.findActivePeople(notLeavingWhere(id)),
      this.findActivePeople({
        ...notLeavingWhere(id),
        companyRoles: { some: { companyId: id, role: ECompanyRole.ChiefAccountant } },
      }),
    ]);
    return {
      parentCompanies:
        company.parentCompanyId === null ? [] : await this.findActiveCompanies(below),
      chiefAccountants: await this.withCurrent(chiefAccountants, company.chiefAccountantId),
      legalRepresentatives: await this.withCurrent(people, company.legalRepId),
    };
  }

  async findDeactivationPreview(id: string): Promise<ICompanyDeactivationPreview> {
    await this.assertExists(id);
    const [openSessionCount, periods] = await Promise.all([
      this.sessions.countOpenAt(id),
      this.prisma.accountingPeriod.findMany({
        where: {
          companyId: id,
          status: LockStatus.OPEN,
          endDate: { lt: columnOfCalendarDate(calendarDateOf(new Date())) },
        },
        orderBy: { startDate: 'asc' },
        select: { startDate: true },
      }),
    ]);
    return {
      openSessionCount,
      openPeriods: periods.map(({ startDate }) => calendarDateOfColumn(startDate).slice(0, 7)),
    };
  }

  async findHistory(
    user: IAuthUser,
    id: string,
    query: RecordHistoryQueryDto,
  ): Promise<PaginatedResult<IRecordHistoryEntry>> {
    await this.assertExists(id);
    return this.history.findPage(
      { objectType: EAuditObjectType.Company, id },
      query,
      composePageViewer(user, EAuditModule.Fin01),
    );
  }

  /** Bảng 3.8: by code, name or tax code; both sides lose their accents and case. */
  private async findMatchingIds(term: string): Promise<string[]> {
    const pattern = `%${escapeLikePattern(term)}%`;
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "companies"
      WHERE unaccent(lower("code")) LIKE unaccent(lower(${pattern}))
         OR unaccent(lower("name")) LIKE unaccent(lower(${pattern}))
         OR lower("taxCode") LIKE lower(${pattern})`;
    return rows.map(({ id }) => id);
  }

  /**
   * FIN-01 QT-32 and QT-16.2: changes to companies are for whoever holds the administrator role
   * at the root company, from an active working company where they hold View of FIN-01, each
   * change as far as the matching cell held at the root company allows (UC 4.6 actors).
   */
  private async describe(user: IAuthUser): Promise<ICompanyViewer> {
    const [held, isRootAdministrator, heldAtRoot, working] = await Promise.all([
      this.permissions.findHeld(user.id, user.activeCompanyId),
      this.permissions.isRootAdministrator(user.id),
      this.permissions.findHeldAtRoot(user.id),
      this.workingCompany.findById(user.activeCompanyId),
    ]);
    const isGroupAdministrator =
      isRootAdministrator && hasPermission(held, EAuditModule.Fin01, EPermissionAction.View);
    return {
      groupCells: isGroupAdministrator ? heldAtRoot : [],
      isWorkingCompanyActive: working?.isActive === true,
    };
  }

  private async findActiveCompanies(excluded: ReadonlySet<string>): Promise<ICodedRef[]> {
    const companies = await this.prisma.company.findMany({
      where: { status: ECompanyStatus.Active },
      orderBy: { code: 'asc' },
      select: CODED_REF_SELECT,
    });
    return companies.filter(({ id }) => !excluded.has(id));
  }

  /** The roles held at these companies, in one query, by company. */
  private async findRoleHoldings(companyIds: string[]): Promise<Map<string, IRoleHolding[]>> {
    if (companyIds.length === 0) {
      return new Map();
    }
    const rows = await this.prisma.userCompanyRole.findMany({
      where: { companyId: { in: companyIds } },
      select: { companyId: true, ...ROLE_HOLDING_SELECT },
    });
    const byCompany = new Map<string, IRoleHolding[]>();
    rows.forEach(({ companyId, ...row }) => {
      byCompany.set(companyId, [...(byCompany.get(companyId) ?? []), toRoleHolding(row)]);
    });
    return byCompany;
  }

  private async findActivePeople(
    where: Prisma.UserWhereInput = {},
  ): Promise<{ id: string; name: string }[]> {
    return this.prisma.user.findMany({
      where: { ...where, ...ACTIVE_USER_WHERE },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: { id: true, name: true },
    });
  }

  /** The active users, and the person named now when not among them: kept until replaced. */
  private async withCurrent(
    people: { id: string; name: string }[],
    currentId: string | null,
  ): Promise<IPersonOption[]> {
    const options = people.map((person) => ({ ...person, isLocked: false }));
    if (currentId === null || people.some(({ id }) => id === currentId)) {
      return options;
    }
    const current = await this.prisma.user.findUnique({
      where: { id: currentId },
      select: { id: true, name: true, status: true },
    });
    return current
      ? [
          ...options,
          {
            id: current.id,
            name: current.name,
            isLocked: current.status !== UserStatus.ACTIVE,
          },
        ]
      : options;
  }

  private async assertExists(id: string): Promise<void> {
    if ((await this.prisma.company.count({ where: { id } })) === 0) {
      throw new NotFoundException('Company not found');
    }
  }
}
