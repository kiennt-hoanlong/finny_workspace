import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EAuditRejectionReason,
  EPermissionAction,
  hasPermission,
  PERMISSION_CATALOGUE,
  withoutAdministratorRefusals,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ScreenCheckDto } from './dto/screen-check.dto';
import { WorkingCompanyService } from './working-company.service';

/**
 * FIN-01 NFR 11: someone who opens the address of a page they may not use sees a refusal, and one
 * rejected line is logged, as for a request the guards refuse. A page with nothing to read until
 * it is used asks here, so the refusal is logged all the same.
 */
@Injectable()
export class ScreenAccessService {
  constructor(
    private readonly permissions: PermissionsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly auditLog: AuditLogService,
  ) {}

  /**
   * Passes when the user holds the cell at the working company; else logs the refusal and throws
   * `403 PERMISSION_DENIED`. The cell is read again here, so a session out of date logs nothing it
   * should not. FIN-03 §1 refuses an administrator the directory's writes, as on its routes.
   * Someone who resigned everywhere is always refused, and the line names the companies of the
   * roles they still hold, as the one of `ResignedGuard` does.
   */
  async check(
    user: IAuthUser,
    { module, action, path }: ScreenCheckDto,
    context: IAuditContext,
  ): Promise<void> {
    if (!PERMISSION_CATALOGUE[module].includes(action)) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        EApiErrorCode.ValidationFailed,
        'The module has no such cell',
      );
    }
    const reason = await this.refusalOf(user, module, action);
    if (reason === null) {
      return;
    }
    await this.auditLog.recordRejection(context, {
      path,
      attempted: composePermissionCode(module, action),
      reason,
      module,
      relatedCompanyIds: user.hasResigned
        ? await this.workingCompany.findCurrentRoleCompanyIds(user.id)
        : undefined,
    });
    throw new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.PermissionDenied,
      'You do not have permission to do this',
    );
  }

  private async refusalOf(
    user: IAuthUser,
    module: EAuditModule,
    action: EPermissionAction,
  ): Promise<EAuditRejectionReason | null> {
    // QT-43.4 e, on its own and not only through a session without a company: this route is open to
    // them because it never lets them through.
    if (user.hasResigned) {
      return EAuditRejectionReason.MissingPermission;
    }
    const held = await this.permissions.findHeld(user.id, user.activeCompanyId);
    if (!hasPermission(held, module, action)) {
      return EAuditRejectionReason.MissingPermission;
    }
    const isRefusedToAdministrators = !hasPermission(
      withoutAdministratorRefusals(held),
      module,
      action,
    );
    if (isRefusedToAdministrators && (await this.workingCompany.isAdministrator(user.id))) {
      // The reason the routes of each module give.
      return module === EAuditModule.Fin03
        ? EAuditRejectionReason.AdministratorRole
        : EAuditRejectionReason.HardLock;
    }
    return null;
  }
}
