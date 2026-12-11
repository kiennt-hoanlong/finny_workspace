import { EAuditModule, ECompanyRole, EPermissionAction } from '@finny/shared';
import { applyDecorators, SetMetadata } from '@nestjs/common';
import { RequirePermission } from './require-permission.decorator';

export const NO_ADMINISTRATOR_KEY = 'refuseAdministrators';
export const REQUIRED_ROLE_KEY = 'requiredCompanyRole';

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

/**
 * A write on an employee record (FIN-01 QT-23.1): as `RequireHrWrite`, and the caller holds the HR
 * role at the working company. A cell switched on for another role is not enough (UC 4.8 row 4).
 */
export const RequireEmployeeWrite = (action: THrWriteAction): MethodDecorator & ClassDecorator =>
  applyDecorators(RequireHrWrite(action), SetMetadata(REQUIRED_ROLE_KEY, ECompanyRole.Hr));
