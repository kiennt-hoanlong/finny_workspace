import { ECompanyRole, ELastHolderKind, EUserAccountStatus, IUserListFilters } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserStatus } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { LoginAttemptsService } from '../auth/login-attempts.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { toLarkLink } from '../lark-accounts/lark-link.view';
import { LarkLinksService } from '../lark-accounts/lark-links.service';
import { SessionsService } from '../sessions/sessions.service';
import { RESIGNED_USER_WHERE } from './active-user';
import { UserListQueryDto } from './dto/user-list-query.dto';
import {
  composeSearchPattern,
  computeUserActions,
  EMAIL_PROTECTED_ROLES,
  findWaitingPasswordEnd,
} from './user-admin.rules';
import { IUserDetailView, IUserListItemView } from './user-admin.view';
import { UserAffiliationsService } from './user-affiliations.service';
import { ADMINISTRATOR_WHERE, IViewer, UserScopeService } from './user-scope.service';
import { UserStandingService } from './user-standing.service';

interface IListedRow {
  id: string;
  status: EUserAccountStatus;
}

const LIST_ITEM_SELECT = (companyId: string) =>
  ({
    id: true,
    name: true,
    email: true,
    lastLoginAt: true,
    mustChangePassword: true,
    tempPasswordUntil: true,
    companyRoles: {
      where: { companyId },
      orderBy: { roleDefinition: { sortOrder: 'asc' } },
      select: { role: true, roleDefinition: { select: { displayName: true } } },
    },
    employees: { where: { companyId }, select: { department: { select: { name: true } } } },
  }) as const satisfies Prisma.UserSelect;

const DETAIL_SELECT = {
  id: true,
  email: true,
  name: true,
  phone: true,
  defaultCompanyId: true,
  status: true,
  lockedAt: true,
  isEmergencyLocked: true,
  lastLoginAt: true,
  updatedAt: true,
} as const satisfies Prisma.UserSelect;

/** The list of users and the user page (FIN-01 UC 4.4 main flow, UC 4.5 step 6, Bảng 3.8). */
@Injectable()
export class UserDirectoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: UserScopeService,
    private readonly standing: UserStandingService,
    private readonly affiliations: UserAffiliationsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly sessions: SessionsService,
    private readonly loginAttempts: LoginAttemptsService,
    private readonly larkLinks: LarkLinksService,
  ) {}

  /**
   * One page of the accounts the caller may list, by name (`findListScope`): search, filters and
   * total all run within that scope. The status is computed in the query, because "Tạm khóa" is not
   * stored on the account: it is a pair of the email and some IP address that is locked now.
   */
  async findPage(
    user: IAuthUser,
    query: UserListQueryDto,
    audit: IAuditContext,
    path: string,
  ): Promise<PaginatedResult<IUserListItemView>> {
    const scope = await this.scope.findListScope(user, audit, path);
    const companyId = user.activeCompanyId ?? '';
    const pattern = composeSearchPattern(query.q);
    const status = Prisma.sql`CASE
      WHEN u."status" = 'LOCKED' THEN 'LOCKED'
      WHEN ${LoginAttemptsService.composeIsLockedNowSql(Prisma.sql`u."email"`)} THEN 'TEMP_LOCKED'
      ELSE 'ACTIVE' END`;
    const matching = Prisma.sql`FROM "users" AS u
      WHERE (
        (${scope.hasCompanyAccounts}::boolean AND (
              EXISTS (SELECT 1 FROM "user_company_roles" AS r
                      WHERE r."userId" = u."id" AND r."companyId" = ${companyId})
              OR NOT EXISTS (SELECT 1 FROM "user_company_roles" AS r WHERE r."userId" = u."id")))
        OR (${scope.hasAdministrators}::boolean AND EXISTS (
              SELECT 1 FROM "user_company_roles" AS r
              WHERE r."userId" = u."id" AND r."role" = 'COMPANY_ADMIN'))
      )
      AND (${pattern}::text IS NULL
           OR unaccent(lower(u."name")) LIKE unaccent(lower(${pattern}::text))
           OR lower(u."email") LIKE lower(${pattern}::text))
      AND (${query.departmentId ?? null}::text IS NULL OR EXISTS (
             SELECT 1 FROM "employees" AS e
             WHERE e."userId" = u."id" AND e."companyId" = ${companyId}
               AND e."departmentId" = ${query.departmentId ?? null}::text))
      AND (${query.role ?? null}::text IS NULL OR EXISTS (
             SELECT 1 FROM "user_company_roles" AS r
             WHERE r."userId" = u."id" AND r."companyId" = ${companyId}
               AND r."role"::text = ${query.role ?? null}::text))
      AND (${query.status ?? null}::text IS NULL OR (${status}) = ${query.status ?? null}::text)`;
    // `id` breaks ties, so two people of one name keep one order across pages.
    const rows = await this.prisma.$queryRaw<IListedRow[]>`
      SELECT u."id", (${status}) AS "status" ${matching}
      ORDER BY u."name" COLLATE "vi-x-icu", u."id"
      LIMIT ${query.limit} OFFSET ${query.skip}`;
    const [count] = await this.prisma.$queryRaw<{ total: number }[]>`
      SELECT count(*)::int AS "total" ${matching}`;
    return new PaginatedResult(await this.toItems(rows, companyId), count?.total ?? 0, query);
  }

  /**
   * What the list can be narrowed by: the departments of the working company and the nine roles. When
   * it holds the administrators alone, only the departments and roles they have there: what the two
   * columns show, and nothing else of the company.
   */
  async findFilters(
    user: IAuthUser,
    audit: IAuditContext,
    path: string,
  ): Promise<IUserListFilters> {
    const { hasCompanyAccounts } = await this.scope.findListScope(user, audit, path);
    const companyId = user.activeCompanyId ?? '';
    const [departments, roles] = await Promise.all([
      this.prisma.department.findMany({
        where: {
          companyId,
          ...(hasCompanyAccounts ? {} : { employees: { some: { user: ADMINISTRATOR_WHERE } } }),
        },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true },
      }),
      this.prisma.companyRoleDefinition.findMany({
        where: hasCompanyAccounts
          ? {}
          : { holders: { some: { companyId, user: ADMINISTRATOR_WHERE } } },
        orderBy: { sortOrder: 'asc' },
        select: { code: true, displayName: true },
      }),
    ]);
    return {
      departments,
      roles: roles.map(({ code, displayName }) => ({ role: code, roleName: displayName })),
    };
  }

  /** `GET /users/:id`: refused unless the caller may open this very page. */
  async findOne(
    user: IAuthUser,
    id: string,
    audit: IAuditContext,
    path: string,
  ): Promise<IUserDetailView> {
    return this.compose(user, id, await this.scope.assertMayView(user, id, audit, path));
  }

  /** The page of an account the caller was already allowed to change. */
  async findAfterChange(user: IAuthUser, id: string): Promise<IUserDetailView> {
    return this.compose(user, id, await this.scope.describe(user));
  }

  private async compose(user: IAuthUser, id: string, viewer: IViewer): Promise<IUserDetailView> {
    const found = await this.prisma.user.findUnique({ where: { id }, select: DETAIL_SELECT });
    if (!found) {
      throw new NotFoundException('User not found');
    }
    // The answer tells it through `actions` only, to whoever could unlock the account.
    const { isEmergencyLocked, ...account } = found;
    const [companies, roles, openSessionCount, runningLocks, reach] = await Promise.all([
      this.workingCompany.findSelectable(id),
      this.affiliations.findRoles(id),
      this.sessions.countOpenOf(id),
      this.loginAttempts.findLocks(account.email),
      this.scope.findReach(user, id),
    ]);
    const [position, resignations, larkLink, resigned, hasEmployeeRecord] = await Promise.all([
      this.affiliations.findPosition(id, user.activeCompanyId),
      this.affiliations.findResignations(id),
      this.larkLinks.findCurrentOf(id),
      this.prisma.user.count({ where: { id, ...RESIGNED_USER_WHERE } }),
      this.affiliations.hasEmployeeRecord(id),
    ]);
    // A locked account is not "temporarily locked", whatever was typed against it since.
    const temporaryLocks = account.status === UserStatus.LOCKED ? [] : runningLocks;
    const lockBlockers = await this.standing.findLastHolders(this.prisma, id);
    // A default company is chosen among the active ones only (QT-08 c).
    const selectableCompanies = companies.filter((company) => company.isActive);
    const status = this.statusOf(account.status, temporaryLocks.length > 0);
    const held = new Set<string>(roles.map(({ role }) => role));
    return {
      ...account,
      status,
      defaultCompanyId: selectableCompanies.some(
        ({ id: companyId }) => companyId === account.defaultCompanyId,
      )
        ? account.defaultCompanyId
        : null,
      selectableCompanies,
      ...position,
      temporaryLocks,
      resignations,
      hasResigned: resigned > 0,
      isSelf: id === user.id,
      openSessionCount,
      roles,
      larkLink: larkLink && toLarkLink(larkLink),
      actions: computeUserActions({
        held: viewer.held,
        status,
        isSelf: id === user.id,
        isInScope: reach.isChangeable,
        isCompanyInactive: reach.isCompanyInactive,
        isCallerActiveDirector: viewer.isActiveDirector,
        isTargetAdministrator: held.has(ECompanyRole.CompanyAdmin),
        holdsEmailProtectedRole: EMAIL_PROTECTED_ROLES.some((role) => held.has(role)),
        isEmergencyLocked,
        hasLarkLink: larkLink !== null,
      }),
      isReportViewerWithoutEmployee: held.has(ECompanyRole.ReportViewer) && !hasEmployeeRecord,
      lockBlockers,
      lastAdministratorOf:
        lockBlockers.find(({ kind }) => kind === ELastHolderKind.Administrator)?.companyNames ?? [],
    };
  }

  private statusOf(stored: UserStatus, isTemporarilyLocked: boolean): EUserAccountStatus {
    if (stored === UserStatus.LOCKED) {
      return EUserAccountStatus.Locked;
    }
    return isTemporarilyLocked ? EUserAccountStatus.TempLocked : EUserAccountStatus.Active;
  }

  private async toItems(rows: IListedRow[], companyId: string): Promise<IUserListItemView[]> {
    const users = await this.prisma.user.findMany({
      where: { id: { in: rows.map((row) => row.id) } },
      select: LIST_ITEM_SELECT(companyId),
    });
    const byId = new Map(users.map((user) => [user.id, user]));
    return rows.flatMap(({ id, status }) => {
      const found = byId.get(id);
      if (!found) {
        return [];
      }
      const { companyRoles, employees, mustChangePassword, tempPasswordUntil, ...user } = found;
      return [
        {
          ...user,
          status,
          temporaryPasswordUntil: findWaitingPasswordEnd({
            status,
            mustChangePassword,
            tempPasswordUntil,
          }),
          departmentName: employees[0]?.department.name ?? null,
          roles: companyRoles.map(({ role, roleDefinition }) => ({
            role,
            roleName: roleDefinition.displayName,
          })),
        },
      ];
    });
  }
}
