import { EAuditModule, EPermissionAction } from '@finny/shared';
import { applyDecorators, SetMetadata } from '@nestjs/common';
import { NO_ADMINISTRATOR_KEY } from './require-hr-write.decorator';
import { RequirePermission } from './require-permission.decorator';

export type TAccountingModule = typeof EAuditModule.Fin02 | typeof EAuditModule.Fin13;

/**
 * A route of the accounting figures: the cell at the working company, refused to anyone holding
 * the administrator role at any company, whatever their other roles allow (FIN-02 UC 4.1 4b).
 */
export const RequireAccountingPermission = (
  module: TAccountingModule,
  action: EPermissionAction,
): MethodDecorator & ClassDecorator =>
  applyDecorators(RequirePermission(module, action), SetMetadata(NO_ADMINISTRATOR_KEY, true));
