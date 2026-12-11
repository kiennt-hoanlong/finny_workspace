import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EAuditRejectionReason,
  ECompanyStatus,
  EPermissionAction,
  hasPermission,
} from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { CompanyRole, Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ACTIVE_USER_WHERE } from './active-user';

export const ADMINISTRATOR_WHERE = {
  companyRoles: { some: { role: CompanyRole.COMPANY_ADMIN } },
} as const satisfies Prisma.UserWhereInput;

/**
 * The accounts administered from a company (FIN-01 Bảng 3.8): whoever holds a role there, and
 * whoever holds none anywhere yet. An account of another company only is not found from here.
 */
export const administeredFrom = (companyId: string | null): Prisma.UserWhereInput => ({
  OR: [
    ...(companyId === null ? [] : [{ companyRoles: { some: { companyId } } }]),
    { companyRoles: { none: {} } },
  ],
});

/** How an account stands to the caller's working company. */
export interface IReach {
  /** The page of the account opens from the working company. */
  isAdministered: boolean;
  /** The routes that change the account accept it from the working company. */
  isChangeable: boolean;
  isCompanyInactive: boolean;
}

export interface IViewer {
  /** The cells the caller holds at the working company. */
  held: string[];
  isActiveDirector: boolean;
}

/** Which accounts a caller reaches, by the working company and by QT-10a. */
@Injectable()
export class UserScopeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly auditLog: AuditLogService,
  ) {}

  /** FIN-01 QT-10a a: holds the director role at any company, and is active (QT-10 b). */
  async isActiveDirector(
    userId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<boolean> {
    const held = await client.userCompanyRole.count({
      where: { userId, role: CompanyRole.CEO, user: ACTIVE_USER_WHERE },
    });
    return held > 0;
  }

  async describe(user: IAuthUser): Promise<IViewer> {
    const [held, isActiveDirector] = await Promise.all([
      this.permissions.findHeld(user.id, user.activeCompanyId),
      this.isActiveDirector(user.id),
    ]);
    return { held, isActiveDirector };
  }

  /** Whether the account is one administered from the caller's working company. */
  async isAdministered(user: IAuthUser, id: string): Promise<boolean> {
    const found = await this.prisma.user.count({
      where: { id, ...administeredFrom(user.activeCompanyId) },
    });
    return found > 0;
  }

  /**
   * From an inactive working company the account matters that still run are those "of someone
   * holding a role at that company" (FIN-01 QT-16.3 b): an account without any role is then out
   * of reach of the routes that change it, though its page still opens.
   */
  async findReach(user: IAuthUser, id: string): Promise<IReach> {
    const companyId = user.activeCompanyId;
    const [isAdministered, company] = await Promise.all([
      this.isAdministered(user, id),
      companyId === null
        ? null
        : this.prisma.company.findUnique({ where: { id: companyId }, select: { status: true } }),
    ]);
    const isCompanyInactive = company?.status === ECompanyStatus.Inactive;
    const holdsRoleThere =
      isCompanyInactive &&
      (await this.prisma.userCompanyRole.count({
        where: { userId: id, companyId: companyId ?? '' },
      })) > 0;
    return {
      isAdministered,
      isChangeable: isAdministered && (!isCompanyInactive || holdsRoleThere),
      isCompanyInactive,
    };
  }

  /** For a route that changes an account: the same answer for "elsewhere" and "nowhere". */
  async assertChangeable(user: IAuthUser, id: string): Promise<void> {
    if (!(await this.findReach(user, id)).isChangeable) {
      throw new NotFoundException('User not found');
    }
  }

  /**
   * Who may open a user page: the View cell for an account administered from the working
   * company, or for an account holding a role at another company where the caller holds the View
   * cell of FIN-01 (its roles show there, UC 4.9 step 1; the review opens it, UC 4.12 step 4; the
   * actions stay those of the working company), or, without any cell, an active director for an
   * account that holds the administrator role somewhere (QT-10a f). A refusal for lack of the cell is logged like the
   * ones of the access guard.
   */
  async assertMayView(
    user: IAuthUser,
    id: string,
    audit: IAuditContext,
    path: string,
  ): Promise<IViewer> {
    const viewer = await this.describe(user);
    const hasView = hasPermission(viewer.held, EAuditModule.Fin01, EPermissionAction.View);
    if (hasView && (await this.isAdministered(user, id))) {
      return viewer;
    }
    if (hasView && (await this.isViewedElsewhere(user.id, id))) {
      return viewer;
    }
    if (viewer.isActiveDirector && (await this.isAdministrator(id))) {
      return viewer;
    }
    if (hasView) {
      throw new NotFoundException('User not found');
    }
    await this.auditLog.recordRejection(audit, {
      path,
      attempted: composePermissionCode(EAuditModule.Fin01, EPermissionAction.View),
      reason: EAuditRejectionReason.MissingPermission,
      module: EAuditModule.Fin01,
    });
    throw new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.PermissionDenied,
      'You do not have permission to do this',
    );
  }

  /**
   * How a control notice names who acted (FIN-01 Bảng 3.3a): by the name of their account, the
   * emergency lock included.
   */
  async findActorName(user: IAuthUser): Promise<string> {
    const { name } = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { name: true },
    });
    return name;
  }

  /** The account holds a role at a company where the caller holds the View cell of FIN-01. */
  private async isViewedElsewhere(callerId: string, id: string): Promise<boolean> {
    const companies = await this.prisma.userCompanyRole.findMany({
      where: { userId: id },
      distinct: ['companyId'],
      select: { companyId: true },
    });
    // One after the other: each company asks for the caller's cells there.
    for (const { companyId } of companies) {
      const held = await this.permissions.findHeld(callerId, companyId);
      if (hasPermission(held, EAuditModule.Fin01, EPermissionAction.View)) {
        return true;
      }
    }
    return false;
  }

  async isAdministrator(id: string): Promise<boolean> {
    const found = await this.prisma.user.count({ where: { id, ...ADMINISTRATOR_WHERE } });
    return found > 0;
  }
}
