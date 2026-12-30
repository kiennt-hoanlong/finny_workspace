import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { composeSharedRowSentences } from '../shared-rows-text';
import { useDeleteEntryImport } from '../use-delete-entry-import';
import { EntryConfirmDialog } from './entry-confirm-dialog';

import type { IEntryImportDetail } from '@finny/shared';

interface IDeleteEntryImportDialogProps {
  detail: IEntryImportDetail;
  onClose: () => void;
  onDeleted: () => void;
}

/**
 * "Xóa lần nhập tệp so-nhat-ky-chung-08-2025.xlsx?" (design 4.17, 5b, Figma 1680:311179) of an import
 * with nothing posted: its drafts have no number yet, so they go for good. One with no entry at all
 * has only its file to lose.
 */
export const DeleteEntryImportDialog = ({
  detail,
  onClose,
  onDeleted,
}: IDeleteEntryImportDialogProps) => {
  const { t } = useTranslation('entryImport');
  // The question stays as it was asked, whatever is read behind it.
  const [asked] = useState(detail);
  const { remove, isPending, problemText } = useDeleteEntryImport(asked, onDeleted);
  const fate = t(
    asked.entryCount > 0 ? 'action.delete.description' : 'action.delete.descriptionEmpty',
  );

  return (
    <EntryConfirmDialog
      hasWarningSign
      closeLabel={t('action.delete.close')}
      confirmLabel={t('action.delete.confirm')}
      consequences={[fate, ...composeSharedRowSentences(t, asked)]}
      isPending={isPending}
      onClose={onClose}
      onConfirm={remove}
      pendingLabel={t('action.delete.pending')}
      problemText={problemText}
      title={t('action.delete.title', { fileName: asked.fileName })}
      tone="destructive"
    />
  );
};
