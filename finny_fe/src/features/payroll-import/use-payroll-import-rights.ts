import { EAuditModule, EPayrollImportStatus, EPermissionAction } from '@finny/shared';

import { useWritePermission } from '@/features/access';

import type { TPayrollImportAction } from './use-payroll-import-action-problem';

/**
 * Which actions an import offers, in the order the buttons stand: what can be undone first, the
 * main one last. As the API has it (L5, M-24): a draft is posted (Ghi sổ) or deleted (Tạo), a
 * posted import is cancelled (Sửa, hủy bút toán đã ghi sổ), a cancelled one offers nothing. Each
 * button is left out for who lacks its cell, and at a company that is not in use (UC 4.16 1a).
 */
export const usePayrollImportRights = (): ((
  status: EPayrollImportStatus,
) => TPayrollImportAction[]) => {
  const canPost = useWritePermission(EAuditModule.Fin13, EPermissionAction.Post);
  const canDelete = useWritePermission(EAuditModule.Fin13, EPermissionAction.Create);
  const canCancel = useWritePermission(EAuditModule.Fin13, EPermissionAction.AmendPosted);

  return (status) => {
    if (status === EPayrollImportStatus.Posted) return canCancel ? ['cancel'] : [];
    if (status !== EPayrollImportStatus.Draft) return [];
    const actions: TPayrollImportAction[] = [];
    if (canDelete) actions.push('delete');
    if (canPost) actions.push('post');
    return actions;
  };
};
