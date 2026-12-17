import { EAuditModule, EPermissionAction } from '@finny/shared';
import { Navigate } from 'react-router';

import { ForbiddenState } from '@/components/common';
import { usePermission } from '@/features/access';
import { ACCOUNTS_PATH } from '@/features/account';
import { PARTNERS_PATH } from '@/features/partner';

/** "Danh mục" of the side menu opens the first catalogue the user may view. */
export const CatalogsPage = () => {
  const canViewAccounts = usePermission(EAuditModule.Fin02, EPermissionAction.View);
  const canViewPartners = usePermission(EAuditModule.Fin03, EPermissionAction.View);

  if (canViewAccounts) return <Navigate replace to={ACCOUNTS_PATH} />;
  if (canViewPartners) return <Navigate replace to={PARTNERS_PATH} />;
  return <ForbiddenState />;
};
