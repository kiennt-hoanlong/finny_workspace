import {
  composePermissionCode,
  CONFIRM_PASSWORD_HEADER,
  decodeConfirmPassword,
  EApiErrorCode,
  EAuditModule,
  EAuditRejectionReason,
  ECompanyRole,
  EPermissionAction,
  hasPermission,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ALLOW_INACTIVE_COMPANY_KEY } from '../../../common/decorators/allow-inactive-company.decorator';
import {
  composeAuditContext,
  IAuditRequest,
} from '../../../common/decorators/audit-context.decorator';
import { CONFIRM_PASSWORD_KEY } from '../../../common/decorators/confirm-password.decorator';
import {
  GROUP_ADMINISTRATOR_KEY,
  TGroupWriteAction,
} from '../../../common/decorators/require-group-administrator.decorator';
import {
  NO_ADMINISTRATOR_KEY,
  REQUIRED_ROLE_KEY,
} from '../../../common/decorators/require-hr-write.decorator';
import {
  IRequiredPermission,
  PERMISSION_KEY,
} from '../../../common/decorators/require-permission.decorator';
import { AppException } from '../../../common/exceptions/app.exception';
import { IAuthUser } from '../../../common/interfaces/auth-user.interface';
import { PermissionsService } from '../../access-control/permissions.service';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { PasswordConfirmationService } from '../password-confirmation.service';
import { WorkingCompanyService } from '../working-company.service';

type TAccessRequest = Request & IAuditRequest & { user?: IAuthUser };

const READ_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'OPTIONS']);

const headerOf = (request: Request, name: string): string | undefined => {
  const value = request.headers[name];
  return typeof value === 'string' ? value : undefined;
};

const pathOf = (request: Request): string =>
  request.originalUrl.split('?')[0] ?? request.originalUrl;

const permissionDenied = (): AppException =>
  new AppException(
    HttpStatus.FORBIDDEN,
    EApiErrorCode.PermissionDenied,
    'You do not have permission to do this',
  );

/** The rules a route adds on the person, beyond the cell held at the working company. */
interface IPersonRules {
  /** The FIN-01 cell a change to the data shared by the group needs at the root company. */
  groupAction: TGroupWriteAction | undefined;
  refusesAdministrators: boolean;
  /** The role an employee write also needs at the working company (QT-23.1). */
  requiredRole: ECompanyRole | undefined;
}

/**
 * What a signed-in request may do, in the order of sequence diagram 2 of FIN-01: the permission
 * and the rules on the person, QT-32 and QT-31.6 (a refusal is logged), then for a write the
 * working company it was prepared in, and last the password asked for again. One guard, so that
 * the order cannot drift apart.
 */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissions: PermissionsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly passwordConfirmation: PasswordConfirmationService,
    private readonly auditLog: AuditLogService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const required = this.reflector.getAllAndOverride<IRequiredPermission | undefined>(
      PERMISSION_KEY,
      targets,
    );
    const needsPassword = this.reflector.getAllAndOverride<boolean | undefined>(
      CONFIRM_PASSWORD_KEY,
      targets,
    );
    if (!required && !needsPassword) {
      return true;
    }
    const request = context.switchToHttp().getRequest<TAccessRequest>();
    const { user } = request;
    if (!user) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        EApiErrorCode.Unauthenticated,
        'Unauthorized',
      );
    }
    if (required) {
      await this.assertPermitted(request, user, required);
      await this.assertPersonRules(request, user, required, {
        groupAction: this.reflector.getAllAndOverride<TGroupWriteAction | undefined>(
          GROUP_ADMINISTRATOR_KEY,
          targets,
        ),
        refusesAdministrators:
          this.reflector.getAllAndOverride<boolean | undefined>(NO_ADMINISTRATOR_KEY, targets) ===
          true,
        requiredRole: this.reflector.getAllAndOverride<ECompanyRole | undefined>(
          REQUIRED_ROLE_KEY,
          targets,
        ),
      });
      if (!READ_METHODS.has(request.method)) {
        const mayBeInactive = this.reflector.getAllAndOverride<boolean | undefined>(
          ALLOW_INACTIVE_COMPANY_KEY,
          targets,
        );
        await this.assertWritable(request, user, mayBeInactive === true);
      }
    }
    if (needsPassword) {
      await this.passwordConfirmation.confirm(
        user,
        decodeConfirmPassword(headerOf(request, CONFIRM_PASSWORD_HEADER)),
        composeAuditContext(request),
      );
    }
    return true;
  }

  private async assertPermitted(
    request: TAccessRequest,
    user: IAuthUser,
    { module, action }: IRequiredPermission,
  ): Promise<void> {
    const held = await this.permissions.findHeld(user.id, user.activeCompanyId);
    if (!hasPermission(held, module, action)) {
      await this.reject(request, module, action, EAuditRejectionReason.MissingPermission);
    }
  }

  /**
   * FIN-01 QT-32: a change to the companies of the group needs the administrator role at the root
   * company and its FIN-01 cell held there, from any working company. QT-31.6: a write on the
   * FIN-01-HR row is refused to whoever holds the administrator role anywhere, a hard lock
   * whatever cells their roles have.
   */
  private async assertPersonRules(
    request: TAccessRequest,
    user: IAuthUser,
    { module, action }: IRequiredPermission,
    { groupAction, refusesAdministrators, requiredRole }: IPersonRules,
  ): Promise<void> {
    if (groupAction) {
      await this.assertGroupAdministrator(request, user, groupAction);
    }
    if (refusesAdministrators && (await this.workingCompany.isAdministrator(user.id))) {
      await this.reject(request, module, action, EAuditRejectionReason.HardLock);
    }
    // QT-23.1: some writes also need a role at the working company, not only a cell of it.
    if (
      requiredRole &&
      !(await this.permissions.holdsRole(user.id, user.activeCompanyId, requiredRole))
    ) {
      await this.reject(request, module, action, EAuditRejectionReason.MissingPermission);
    }
  }

  /**
   * QT-32 b and UC 4.6: the administrator role at the root company, and there the cell asked for.
   * Holding the administrator role at no company, no change of the matrix could let the caller
   * through (the Create, Update and Delete cells of FIN-01 belong to that role only, Bảng 3.1a
   * row 4): a hard lock. Holding it elsewhere only, being given it at the root company would let
   * them through (QT-34 h), and a cell switched off there (QT-40 b): a missing permission.
   */
  private async assertGroupAdministrator(
    request: TAccessRequest,
    user: IAuthUser,
    action: TGroupWriteAction,
  ): Promise<void> {
    const module = EAuditModule.Fin01;
    if (!(await this.permissions.isRootAdministrator(user.id))) {
      const reason = (await this.workingCompany.isAdministrator(user.id))
        ? EAuditRejectionReason.MissingPermission
        : EAuditRejectionReason.HardLock;
      await this.reject(request, module, action, reason);
    }
    const heldAtRoot = await this.permissions.findHeldAtRoot(user.id);
    if (!hasPermission(heldAtRoot, module, action)) {
      await this.reject(request, module, action, EAuditRejectionReason.MissingPermission);
    }
  }

  /** Logs the refused cell, then refuses. */
  private async reject(
    request: TAccessRequest,
    module: EAuditModule,
    action: EPermissionAction,
    reason: EAuditRejectionReason,
  ): Promise<never> {
    await this.auditLog.recordRejection(composeAuditContext(request), {
      path: pathOf(request),
      attempted: composePermissionCode(module, action),
      reason,
      module,
    });
    throw permissionDenied();
  }

  /**
   * FIN-01 QT-08 d e and QT-16.2: a write belongs to the company the session works in now, and
   * that company is active unless the route is one of the account matters of QT-16.3 b.
   */
  private async assertWritable(
    request: TAccessRequest,
    user: IAuthUser,
    mayBeInactive: boolean,
  ): Promise<void> {
    const company = await this.workingCompany.findById(user.activeCompanyId);
    if (!company || headerOf(request, WORKING_COMPANY_HEADER) !== company.id) {
      throw new AppException(
        HttpStatus.CONFLICT,
        EApiErrorCode.WorkingCompanyChanged,
        'The working company has changed. Reload the page.',
      );
    }
    if (!company.isActive && !mayBeInactive) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        EApiErrorCode.CompanyInactive,
        'This company is inactive: it can only be looked at',
      );
    }
  }
}
