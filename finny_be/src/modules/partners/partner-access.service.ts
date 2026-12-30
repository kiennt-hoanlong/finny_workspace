import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EAuditRejectionReason,
  EPermissionAction,
  hasPermission,
  PARTNER_WRITE_ACTIONS,
} from '@finny/shared';
import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CompanyRole } from '@prisma/client';
import {
  composeAuditContext,
  IAuditRequest,
} from '../../common/decorators/audit-context.decorator';
import {
  IRequiredPermission,
  PERMISSION_KEY,
} from '../../common/decorators/require-permission.decorator';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';

/** The cells of FIN-03 that change the directory; the session leaves them out as this refuses. */
const WRITE_ACTIONS: ReadonlySet<EPermissionAction> = new Set(PARTNER_WRITE_ACTIONS);

/** What of a request a refusal is logged with. */
export type TPartnerAccessRequest = IAuditRequest & { originalUrl: string };

/**
 * Who may do what on the directory (QT-19). The cell of the matrix at the company the session
 * works in, as `AccessGuard` checks it, and one rule of FIN-03 on top: someone who holds the
 * administrator role at any company does not create, edit or delete partners, even with another
 * role that holds the cell (FIN-03 §1).
 */
@Injectable()
export class PartnerAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly auditLog: AuditLogService,
  ) {}

  /**
   * For a cell that depends on what the request asks, such as a change of status (QT-19 e). At the
   * working company, or at `companyId` for a row of "Thiết lập theo pháp nhân" (QT-19 b).
   */
  async assert(
    request: TPartnerAccessRequest,
    user: IAuthUser,
    action: EPermissionAction,
    companyId: string | null = user.activeCompanyId,
  ): Promise<void> {
    const held = await this.permissions.findHeld(user.id, companyId);
    if (!hasPermission(held, EAuditModule.Fin03, action)) {
      return this.refuse(request, action, EAuditRejectionReason.MissingPermission);
    }
    await this.assertNotAdministrator(request, user, action);
  }

  /** The rule of FIN-03 §1, for a route whose cell `AccessGuard` has already checked. */
  async assertNotAdministrator(
    request: TPartnerAccessRequest,
    user: IAuthUser,
    action: EPermissionAction,
  ): Promise<void> {
    if (!WRITE_ACTIONS.has(action)) {
      return;
    }
    if (await this.isAdministrator(user.id)) {
      await this.refuse(request, action, EAuditRejectionReason.AdministratorRole);
    }
  }

  /**
   * Whoever may edit partners at the working company may see a person's numbers in full (QT-34 b),
   * so also finds partners by them, by a phone or an email (UC 4.1 bước 3). An administrator only
   * sees them masked.
   */
  async seesPrivateFields(user: IAuthUser): Promise<boolean> {
    const held = await this.permissions.findHeld(user.id, user.activeCompanyId);
    return (
      hasPermission(held, EAuditModule.Fin03, EPermissionAction.Update) &&
      !(await this.isAdministrator(user.id))
    );
  }

  /**
   * UC 4.6 step 7: who gets a person's numbers as typed in the error file of an import, to correct
   * its rows and send them again. Who uploaded the file has those numbers already, so needs no
   * Update cell; an administrator gets them masked, whoever uploaded it.
   */
  async seesImportedNumbers(user: IAuthUser, uploaderId: string | null): Promise<boolean> {
    return user.id === uploaderId
      ? !(await this.isAdministrator(user.id))
      : this.seesPrivateFields(user);
  }

  /**
   * Holds the administrator role at any company. Such a user changes nothing in the directory, and
   * sees a person's numbers masked even when another role would show them (QT-34 b).
   */
  async isAdministrator(userId: string): Promise<boolean> {
    const administratorRoles = await this.prisma.userCompanyRole.count({
      where: { userId, role: CompanyRole.COMPANY_ADMIN },
    });
    return administratorRoles > 0;
  }

  private async refuse(
    request: TPartnerAccessRequest,
    action: EPermissionAction,
    reason: EAuditRejectionReason,
  ): Promise<never> {
    await this.auditLog.recordRejection(composeAuditContext(request), {
      path: request.originalUrl.split('?')[0] ?? request.originalUrl,
      attempted: composePermissionCode(EAuditModule.Fin03, action),
      reason,
      module: EAuditModule.Fin03,
    });
    throw new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.PermissionDenied,
      'You do not have permission to do this',
    );
  }
}

/**
 * Put on every controller of FIN-03. It runs after `AccessGuard`, which has checked the cell a
 * route names, and adds the administrator rule to a route that changes the directory.
 */
@Injectable()
export class PartnerAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly access: PartnerAccessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<IRequiredPermission | undefined>(
      PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );
    const request = context
      .switchToHttp()
      .getRequest<TPartnerAccessRequest & { user?: IAuthUser }>();
    if (required?.module === EAuditModule.Fin03 && request.user) {
      await this.access.assertNotAdministrator(request, request.user, required.action);
    }
    return true;
  }
}
