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
import { WorkingCompanyService } from '../auth/working-company.service';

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

/** Whose accounts the list of users holds for a caller. With neither, it holds nobody. */
export interface IListScope {
  /** The accounts administered from the working company (Bảng 3.8). */
  hasCompanyAccounts: boolean;
  /** Whoever holds the administrator role at any company (QT-10a f). */
  hasAdministrators: boolean;
}

/** Which accounts a caller reaches, by the working company and by QT-10a. */
@Injectable()
export class UserScopeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly auditLog: AuditLogService,
    private readonly workingCompany: WorkingCompanyService,
  ) {}

  /** The one meaning of an active director, which the session tells the pages as well. */
  isActiveDirector(userId: string): Promise<boolean> {
    return this.workingCompany.isActiveDirector(userId);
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

  /**
   * Whose accounts the list and its filters hold, read again on every request. The View cell at the
   * working company opens the list of that company, with the administrators of the others for an
   * active director. Without the cell an active director "at any working company" gets the
   * administrators alone (QT-10a f). Everyone else is refused, and that is logged.
   */
  async findListScope(user: IAuthUser, audit: IAuditContext, path: string): Promise<IListScope> {
    const { held, isActiveDirector } = await this.describe(user);
    if (hasPermission(held, EAuditModule.Fin01, EPermissionAction.View)) {
      return { hasCompanyAccounts: true, hasAdministrators: isActiveDirector };
    }
    if (isActiveDirector && user.activeCompanyId !== null) {
      return { hasCompanyAccounts: false, hasAdministrators: true };
    }
    return this.refuseView(audit, path);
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
   * account that holds the administrator role somewhere (QT-10a f). With the cell, an account whose
   * roles are all at companies where the caller holds none is refused too (mục 6 dòng 11); one the
   * caller shares a company with is not found from here. A refusal is logged like the ones of the
   * access guard.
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
    if (hasView && !(await this.worksOnlyElsewhere(user.id, id))) {
      throw new NotFoundException('User not found');
    }
    return this.refuseView(audit, path);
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

  /** Logs that the View cell is missing, as the access guard does, then refuses. */
  private async refuseView(audit: IAuditContext, path: string): Promise<never> {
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

  /** The account holds roles, none of them at a company where the caller holds one. */
  private async worksOnlyElsewhere(callerId: string, id: string): Promise<boolean> {
    const isShared = { company: { userRoles: { some: { userId: callerId } } } };
    const found = await this.prisma.user.count({
      where: { id, companyRoles: { some: {}, none: isShared } },
    });
    return found > 0;
  }

  async isAdministrator(id: string): Promise<boolean> {
    const found = await this.prisma.user.count({ where: { id, ...ADMINISTRATOR_WHERE } });
    return found > 0;
  }
}
