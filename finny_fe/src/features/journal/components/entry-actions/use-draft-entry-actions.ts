import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { getErrorTextKey, hasErrorCode } from '@/lib';
import { useToast } from '@mindra-ui';

import { JOURNAL_DRAFTS_PATH, journalEntryPath } from '../../config';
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
  const navigate = useNavigate();
  const { showToast } = useToast();
  const removal = useDeleteJournalEntryMutation();
  const posting = usePostJournalEntryMutation();
  const [isDeleteOpen, setDeleteOpen] = useState(false);
  const entryPath = journalEntryPath(id);

  const remove = (): void => {
    removal.mutate(
      { id, version },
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
    if (hasErrorCode(error, EApiErrorCode.JournalEntryStale))
      return t('errors.JOURNAL_ENTRY_STALE');
    return t(getErrorTextKey(error), { ns: 'common' });
  };

  return {
    isDeleteOpen,
    openDelete: (): void => {
      setDeleteOpen(true);
    },
    closeDelete: (): void => {
      setDeleteOpen(false);
      removal.reset();
    },
    remove,
    isDeleting: removal.isPending,
    deleteError: getDeleteError(),
    post,
    isPosting: posting.isPending,
  };
};
