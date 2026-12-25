import { EAuditModule, EPermissionAction } from '@finny/shared';
import { SetMetadata } from '@nestjs/common';

export const PERMISSION_KEY = 'requiredPermission';

export interface IRequiredPermission {
  module: EAuditModule;
  action: EPermissionAction;
}

/**
 * The cell of the permission matrix a route needs. The caller must hold it, through a role, at
 * the company the session works in (FIN-01 QT-26). A write also has to name that company.
 */
export const RequirePermission = (
  module: EAuditModule,
  action: EPermissionAction,
): MethodDecorator & ClassDecorator =>
  SetMetadata<string, IRequiredPermission>(PERMISSION_KEY, { module, action });

export const SERVICE_PERMISSION_KEY = 'permissionReadByService';

/**
 * Names the cell of a route whose service reads it itself, because something else may let the
 * caller in as well. It lets nobody in and keeps nobody out: it only tells a guard that refuses
 * before the service what to log (QT-34 h).
 */
export const PermissionReadByService = (
  module: EAuditModule,
  action: EPermissionAction,
): MethodDecorator =>
  SetMetadata<string, IRequiredPermission>(SERVICE_PERMISSION_KEY, { module, action });
