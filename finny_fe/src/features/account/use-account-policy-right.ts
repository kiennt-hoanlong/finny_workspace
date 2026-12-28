import { EAccountScope, EAuditModule, EPermissionAction } from '@finny/shared';

import { usePermission, useRootPermission } from '@/features/access';

/**
 * Whether the user may set the manual control level of an account of the scope (3c, QT-63 f):
 * "Đổi chính sách" at Hoàn Long for a shared account, at the working company for one of its own.
 * The same rule as the backend, which checks every save.
 */
export const useAccountPolicyRight = (scope: EAccountScope): boolean => {
  const isHeldHere = usePermission(EAuditModule.Fin02, EPermissionAction.ChangePolicy);
  const isHeldAtRoot = useRootPermission(EAuditModule.Fin02, EPermissionAction.ChangePolicy);
  return scope === EAccountScope.Shared ? isHeldAtRoot : isHeldHere;
};
