import { composePermissionCode, EApiErrorCode, EAuditRejectionReason } from '@finny/shared';
import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ALLOW_RESIGNED_KEY } from '../../../common/decorators/allow-resigned.decorator';
import {
  composeAuditContext,
  IAuditRequest,
} from '../../../common/decorators/audit-context.decorator';
import { pathOf } from '../../../common/decorators/request-path.decorator';
import {
  IRequiredPermission,
  PERMISSION_KEY,
  SERVICE_PERMISSION_KEY,
} from '../../../common/decorators/require-permission.decorator';
import { AppException } from '../../../common/exceptions/app.exception';
import { IAuthUser } from '../../../common/interfaces/auth-user.interface';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { WorkingCompanyService } from '../working-company.service';

type TSignedInRequest = Request & IAuditRequest & { user?: IAuthUser };

/**
 * Someone who resigned at every company while the account is still open only reads "my profile",
 * asks for the payroll account of their own record (owner decision of TASK-1353) and logs out
 * (FIN-01 QT-43.4 e, UC 4.1 5c). Refuses by default: a route is open to them only when its
 * own handler carries `@AllowResigned()`. Runs after the JWT guard, which reads the flag with the
 * session on every request, and before `AccessGuard`, so no cell and no password is looked at.
 */
@Injectable()
export class ResignedGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly workingCompany: WorkingCompanyService,
    private readonly auditLog: AuditLogService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TSignedInRequest>();
    const { user } = request;
    if (!user?.hasResigned) {
      return true;
    }
    if (this.reflector.get<boolean | undefined>(ALLOW_RESIGNED_KEY, context.getHandler())) {
      return true;
    }
    const required =
      this.reflector.getAllAndOverride<IRequiredPermission | undefined>(PERMISSION_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ??
      this.reflector.get<IRequiredPermission | undefined>(
        SERVICE_PERMISSION_KEY,
        context.getHandler(),
      );
    if (required) {
      await this.logRefusal(request, user, required);
    }
    throw new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.ResignedProfileOnly,
      'You have resigned: only your own profile is open to you',
    );
  }

  /**
   * QT-34 h: a route that needs a cell counts as one refusal for want of it, as `AccessGuard` logs
   * it. The session has no working company, so the line names those of the roles left: that is
   * where the monthly report looks for it (QT-46.3 b).
   */
  private async logRefusal(
    request: TSignedInRequest,
    user: IAuthUser,
    { module, action }: IRequiredPermission,
  ): Promise<void> {
    await this.auditLog.recordRejection(composeAuditContext(request), {
      path: pathOf(request),
      attempted: composePermissionCode(module, action),
      reason: EAuditRejectionReason.MissingPermission,
      module,
      relatedCompanyIds: await this.workingCompany.findCurrentRoleCompanyIds(user.id),
    });
  }
}
