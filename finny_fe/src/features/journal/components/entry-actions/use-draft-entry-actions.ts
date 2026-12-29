import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { getNoSaveErrorText, getWriteErrorText } from '@/lib';
import { useToast } from '@mindra-ui';

import { JOURNAL_DRAFTS_PATH, journalEntryPath } from '../../config';
import { formatEntryChange } from '../../entry-change-text';
import { useDeleteJournalEntryMutation, usePostJournalEntryMutation } from '../../hooks';
import { getPostedToastText, toPostedState, toRefusedState } from './post-outcome';

import type { IJournalEntryDetail } from '@finny/shared';

/**
 * "Xóa" and "Ghi sổ" of a draft on its page (UC 4.2 xóa nháp, UC 4.4). A deleted draft leaves for
 * the drafts tab, and "Back" does not lead to it again. A posting, done or refused, opens the page
 * again with what it found, which the note under the title says.
 */
export const useDraftEntryActions = ({
  id,
  version,
}: Pick<IJournalEntryDetail, 'id' | 'version'>) => {
  const { t } = useTranslation('journal');
  const { t: tCommon } = useTranslation('common');
  const navigate = useNavigate();
  const { showToast } = useToast();
  const removal = useDeleteJournalEntryMutation();
  const posting = usePostJournalEntryMutation();
  /** The version the question is asked about: one saved since is not deleted without being seen. */
  const [askedVersion, setAskedVersion] = useState<number | null>(null);
  const entryPath = journalEntryPath(id);

  const remove = (): void => {
    if (askedVersion === null) return;
    removal.mutate(
      { id, version: askedVersion },
      {
        onSuccess: () => {
          showToast(t('entryActions.deleted'));
          void navigate(JOURNAL_DRAFTS_PATH, { replace: true });
        },
      },
    );
  };

  const post = (): void => {
    posting.mutate(
      { id, version },
      {
        onSuccess: (posted) => {
          const text = getPostedToastText(t, posted.entry.entryNumber, posted.notices);
          if (text) showToast(text);
          void navigate(entryPath, { replace: true, state: toPostedState(posted) });
        },
        onError: (error) => {
          void navigate(entryPath, { replace: true, state: toRefusedState(error) });
        },
      },
    );
  };

  const getDeleteError = (): string | null => {
    const { error } = removal;
    if (!error) return null;
    return (
      formatEntryChange(t, tCommon, error) ??
      getNoSaveErrorText(error, tCommon, (other) => getWriteErrorText(other, tCommon))
    );
  };

  return {
    isDeleteOpen: askedVersion !== null,
    openDelete: (): void => {
      setAskedVersion(version);
    },
    closeDelete: (): void => {
      setAskedVersion(null);
      removal.reset();
    },
    remove,
    isDeleting: removal.isPending,
    deleteError: getDeleteError(),
    post,
    isPosting: posting.isPending,
  };
};
