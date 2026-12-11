import { EAuditModule, EPermissionAction } from '@finny/shared';
import { applyDecorators, SetMetadata } from '@nestjs/common';
import { RequirePermission } from './require-permission.decorator';

export const GROUP_ADMINISTRATOR_KEY = 'requireGroupAdministrator';

export type TGroupWriteAction =
  | typeof EPermissionAction.Create
  | typeof EPermissionAction.Update
  | typeof EPermissionAction.Delete;

/**
 * A change to the data shared by the whole group, such as the companies (FIN-01 QT-32, UC 4.6):
 * the View cell of FIN-01 at the working company, and, whatever company the session works in, the
 * administrator role at the root company with this cell of FIN-01 (and View) held there.
 */
export const RequireGroupAdministrator = (
  action: TGroupWriteAction,
): MethodDecorator & ClassDecorator =>
  applyDecorators(
    RequirePermission(EAuditModule.Fin01, EPermissionAction.View),
    SetMetadata<string, TGroupWriteAction>(GROUP_ADMINISTRATOR_KEY, action),
  );
