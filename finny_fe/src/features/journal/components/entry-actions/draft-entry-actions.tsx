import { EJournalEntryAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button, buttonVariants } from '@mindra-ui';

import { journalEntryEditPath } from '../../config';
import { DeleteDraftDialog } from './delete-draft-dialog';
import { useDraftEntryActions } from './use-draft-entry-actions';

import type { IJournalEntryDetail } from '@finny/shared';

/**
 * "Sửa", "Xóa", "Ghi sổ" in the title row of a draft (Figma 1475:233541), each one the server
 * allows. "Ghi sổ" asks nothing first (G2). Nothing for an entry that is not a draft, but for the
 * question of "Xóa": it stays to say that someone has just posted the entry.
 */
export const DraftEntryActions = ({ entry }: { entry: IJournalEntryDetail }) => {
  const { t } = useTranslation('journal');
  const actions = useDraftEntryActions(entry);
  const canEdit = entry.allowedActions.includes(EJournalEntryAction.EditDraft);
  const canDelete = entry.allowedActions.includes(EJournalEntryAction.DeleteDraft);
  const canPost = entry.allowedActions.includes(EJournalEntryAction.Post);
  if (!canEdit && !canDelete && !canPost && !actions.isDeleteOpen) return null;

  return (
    <>
      {canEdit ? (
        <Link
          className={buttonVariants({ variant: 'outline' })}
          state={actions.draftList}
          to={journalEntryEditPath(entry.id)}
        >
          {t('entryActions.edit')}
        </Link>
      ) : null}
      {canDelete ? (
        <Button onClick={actions.openDelete} variant="destructive">
          {t('entryActions.delete')}
        </Button>
      ) : null}
      {canPost ? (
        <Button disabled={actions.isPosting} onClick={actions.post}>
          {actions.isPosting ? t('entryActions.posting') : t('entryActions.post')}
        </Button>
      ) : null}
      {actions.isDeleteOpen ? (
        <DeleteDraftDialog
          error={actions.deleteError}
          isPending={actions.isDeleting}
          onCancel={actions.closeDelete}
          onConfirm={actions.remove}
        />
      ) : null}
    </>
  );
};
