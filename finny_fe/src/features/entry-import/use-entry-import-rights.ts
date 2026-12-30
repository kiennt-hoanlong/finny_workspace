import { EAuditModule, EEntryImportStatus, EPermissionAction } from '@finny/shared';

import { useWritePermission } from '@/features/access';

import type { IEntryImport } from '@finny/shared';

/** What can be done to an import as a whole. */
export type TEntryImportAction = 'delete' | 'cancel' | 'post';

/**
 * Which actions an import offers, in the order its buttons stand, the main one last ("Quy tắc" of UC
 * 4.17). With nothing posted it is deleted (Tạo), with anything posted cancelled (Sửa, hủy bút toán
 * đã ghi sổ); as long as drafts are left they are posted (Ghi sổ). A cancelled one offers nothing.
 * Each button is left out for who lacks its cell (1a), and at a company that is not in use.
 */
export const useEntryImportRights = ({
  status,
  draftCount,
}: Pick<IEntryImport, 'status' | 'draftCount'>): TEntryImportAction[] => {
  const canPost = useWritePermission(EAuditModule.Fin13, EPermissionAction.Post);
  const canDelete = useWritePermission(EAuditModule.Fin13, EPermissionAction.Create);
  const canCancel = useWritePermission(EAuditModule.Fin13, EPermissionAction.AmendPosted);
  if (status === EEntryImportStatus.Cancelled) return [];

  const actions: TEntryImportAction[] = [];
  const isDraft = status === EEntryImportStatus.Draft;
  if (isDraft && canDelete) actions.push('delete');
  if (!isDraft && canCancel) actions.push('cancel');
  if (draftCount > 0 && canPost) actions.push('post');
  return actions;
};
