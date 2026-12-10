import {
  composePermissionCode,
  CONFIRM_PASSWORD_HEADER,
  decodeConfirmPassword,
  EApiErrorCode,
  EAuditRejectionReason,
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

/**
 * What a signed-in request may do, in the order of sequence diagram 2 of FIN-01: the permission
 * (a refusal is logged), then for a write the working company it was prepared in, and last the
 * password asked for again. One guard, so that the order cannot drift apart.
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
    if (hasPermission(held, module, action)) {
      return;
    }
    await this.auditLog.recordRejection(composeAuditContext(request), {
      path: request.originalUrl.split('?')[0] ?? request.originalUrl,
      attempted: composePermissionCode(module, action),
      reason: EAuditRejectionReason.MissingPermission,
      module,
    });
    throw new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.PermissionDenied,
      'You do not have permission to do this',
    );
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
