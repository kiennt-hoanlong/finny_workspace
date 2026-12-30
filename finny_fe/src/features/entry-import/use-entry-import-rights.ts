import { EAuditModule, EEntryImportStatus, EPermissionAction } from '@finny/shared';

import { useWritePermission } from '@/features/access';

import type { IEntryImport } from '@finny/shared';

/** What can be done to an import as a whole. */
export type TEntryImportAction = 'post';

/**
 * Which actions an import offers, in the order its buttons stand ("Quy tắc" of UC 4.17): as long as
 * drafts are left they are posted (Ghi sổ), and a cancelled one offers nothing. Each button is left
 * out for who lacks its cell (1a), and at a company that is not in use.
 */
export const useEntryImportRights = ({
  status,
  draftCount,
}: Pick<IEntryImport, 'status' | 'draftCount'>): TEntryImportAction[] => {
  const canPost = useWritePermission(EAuditModule.Fin13, EPermissionAction.Post);

  if (status === EEntryImportStatus.Cancelled) return [];
  return draftCount > 0 && canPost ? ['post'] : [];
};
