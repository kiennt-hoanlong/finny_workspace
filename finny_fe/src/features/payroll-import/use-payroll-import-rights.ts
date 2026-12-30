import { EAuditModule, EPayrollImportStatus, EPermissionAction } from '@finny/shared';

import { useWritePermission } from '@/features/access';

import type { IPayrollImport } from '@finny/shared';

import type { TPayrollImportAction } from './use-payroll-import-action-problem';

/**
 * Which actions an import offers, in the order the buttons stand: what can be undone first, the
 * main one last ("Quy tắc" of UC 4.16). With nothing posted it is deleted (Tạo), with anything
 * posted cancelled (Sửa, hủy bút toán đã ghi sổ); as long as drafts are left they are posted (Ghi
 * sổ). A cancelled one offers nothing. Each button is left out for who lacks its cell, and at a
 * company that is not in use (1a).
 */
export const usePayrollImportRights = (): ((
  payrollImport: Pick<IPayrollImport, 'status' | 'draftCount'>,
) => TPayrollImportAction[]) => {
  const canPost = useWritePermission(EAuditModule.Fin13, EPermissionAction.Post);
  const canDelete = useWritePermission(EAuditModule.Fin13, EPermissionAction.Create);
  const canCancel = useWritePermission(EAuditModule.Fin13, EPermissionAction.AmendPosted);

  return ({ status, draftCount }) => {
    if (status === EPayrollImportStatus.Cancelled) return [];
    const actions: TPayrollImportAction[] = [];
    if (status === EPayrollImportStatus.Draft && canDelete) actions.push('delete');
    if (status === EPayrollImportStatus.Posted && canCancel) actions.push('cancel');
    if (draftCount > 0 && canPost) actions.push('post');
    return actions;
  };
};
