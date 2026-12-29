import { EAuditModule, EPermissionAction } from '@finny/shared';

import { usePermission } from '@/features/access';
import { useSessionQuery } from '@/features/auth';

import type { TNumberingAdvice } from './types';

/** The version of 1a and 2a for the user signed in, at the working company. */
export const useNumberingAdvice = (): TNumberingAdvice => {
  const isCompanyInactive = useSessionQuery().data?.activeCompany?.isActive === false;
  const canUpdate = usePermission(EAuditModule.Fin02, EPermissionAction.Update);
  if (isCompanyInactive) return 'inactive';
  return canUpdate ? 'update' : 'view';
};
