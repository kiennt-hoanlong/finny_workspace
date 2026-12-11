import { EAuditModule, EPermissionAction } from '@finny/shared';
import { applyDecorators, SetMetadata } from '@nestjs/common';
import { RequirePermission } from './require-permission.decorator';

export const NO_ADMINISTRATOR_KEY = 'refuseAdministrators';

type THrWriteAction =
  | typeof EPermissionAction.Create
  | typeof EPermissionAction.Update
  | typeof EPermissionAction.Delete;

/**
 * A write on the FIN-01-HR row: the cell at the working company, refused to anyone holding the
 * administrator role at any company, whatever their other roles allow (FIN-01 QT-31.6).
 */
export const RequireHrWrite = (action: THrWriteAction): MethodDecorator & ClassDecorator =>
  applyDecorators(
    RequirePermission(EAuditModule.Fin01Hr, action),
    SetMetadata(NO_ADMINISTRATOR_KEY, true),
  );
