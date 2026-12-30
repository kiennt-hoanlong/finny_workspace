import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { countOf } from '../format';
import { usePostEntryImport } from '../use-post-entry-import';
import { EntryConfirmDialog } from './entry-confirm-dialog';

import type { IEntryImport } from '@finny/shared';

import type { IEntryPostOutcome } from '../types';

interface IPostEntryImportDialogProps {
  entryImport: IEntryImport;
  onClose: () => void;
  /** Every draft was posted. */
  onPosted: () => void;
  /** Drafts are left: what the page is to tell. */
  onHeld: (outcome: IEntryPostOutcome) => void;
}

/**
 * "Ghi sổ 2 bút toán nhập bù của Mindra?" (design 4.17 bước 5, Figma 1665:236281): the drafts the
 * import had when the dialog opened. Posting a large file takes a few seconds: the dialog says so on
 * its button and waits.
 */
export const PostEntryImportDialog = ({
  entryImport,
  onClose,
  onPosted,
  onHeld,
}: IPostEntryImportDialogProps) => {
  const { t } = useTranslation('entryImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const { askedCount, post, isPending, problemText } = usePostEntryImport(entryImport, {
    onPosted,
    onHeld,
  });

  return (
    <EntryConfirmDialog
      closeLabel={t('action.post.close')}
      confirmLabel={t('action.post.confirm')}
      isPending={isPending}
      onClose={onClose}
      onConfirm={post}
      pendingLabel={t('action.post.pending')}
      problemText={problemText}
      title={t('action.post.title', { ...countOf(askedCount), company })}
    />
  );
};
