import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  EPermissionAction,
  hasPermission,
  IMMEDIATE_NOTICE_ROLES,
  ECompanyRole,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { PasswordConfirmationService } from '../auth/password-confirmation.service';

export interface IViewedCompany {
  id: string;
  code: string;
  name: string;
  shortName: string | null;
  status: string;
  allowDualRoles: boolean;
}

export interface IRoleChangeRequest {
  confirmPassword: string | undefined;
  audit: IAuditContext;
  path: string;
}

/**
 * Who may assign or remove roles at a company: the Update cell of FIN-01 held there, whatever
 * company the session works in (FIN-01 UC 4.9, actor; QT-32 c). A role of the seven of QT-46.1 b
 * also asks for the caller's password (QT-03b).
 */
@Injectable()
export class RoleCompanyAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly passwordConfirmation: PasswordConfirmationService,
    private readonly auditLog: AuditLogService,
  ) {}

  /**
   * The companies where the caller holds the View cell of FIN-01, by code: what the role blocks
   * of a user page and the review screens show (UC 4.9 step 1, UC 4.12).
   */
  async findViewedCompanies(userId: string): Promise<IViewedCompany[]> {
    const companies = await this.prisma.company.findMany({
      where: { userRoles: { some: { userId } } },
      orderBy: { code: 'asc' },
      select: {
        id: true,
        code: true,
        name: true,
        shortName: true,
        status: true,
        allowDualRoles: true,
      },
    });
    const viewed: IViewedCompany[] = [];
    // One after the other: each company asks for the caller's cells there.
    for (const company of companies) {
      if (await this.canView(userId, company.id)) {
        viewed.push(company);
      }
    }
    return viewed;
  }

  async canView(userId: string, companyId: string): Promise<boolean> {
    const held = await this.permissions.findHeld(userId, companyId);
    return hasPermission(held, EAuditModule.Fin01, EPermissionAction.View);
  }

  async canChange(userId: string, companyId: string): Promise<boolean> {
    const held = await this.permissions.findHeld(userId, companyId);
    return hasPermission(held, EAuditModule.Fin01, EPermissionAction.Update);
  }

  /** Refuses, and logs the refusal (QT-34 h), a caller without the cell at that company. */
  async assertMayChange(
    user: IAuthUser,
    subjectId: string,
    companyId: string,
    { audit, path }: Pick<IRoleChangeRequest, 'audit' | 'path'>,
  ): Promise<void> {
    if (!(await this.canChange(user.id, companyId))) {
      await this.auditLog.recordRejection(audit, {
        path,
        attempted: composePermissionCode(EAuditModule.Fin01, EPermissionAction.Update),
        reason: EAuditRejectionReason.MissingPermission,
        module: EAuditModule.Fin01,
        objectType: EAuditObjectType.UserCompanyRole,
        objectId: `${subjectId}:${companyId}`,
        companyId,
      });
      throw new AppException(
        HttpStatus.FORBIDDEN,
        EApiErrorCode.PermissionDenied,
        'You do not have permission to do this',
      );
    }
  }

  /** The caller's password, when one of the roles is among the seven of QT-46.1 b (QT-03b). */
  async confirmPasswordFor(
    user: IAuthUser,
    roles: readonly ECompanyRole[],
    { audit, confirmPassword }: Pick<IRoleChangeRequest, 'audit' | 'confirmPassword'>,
  ): Promise<void> {
    if (roles.some((role) => IMMEDIATE_NOTICE_ROLES.includes(role))) {
      await this.passwordConfirmation.confirm(user, confirmPassword, audit);
    }
  }
}
