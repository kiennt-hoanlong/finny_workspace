import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';

import {
  getErrorTextKey,
  getNoSaveErrorText,
  getWriteErrorText,
  isAnswerLost,
  isApiError,
  useIsMounted,
} from '@/lib';
import { useToast } from '@mindra-ui';

import { journalEntryPath, keepDraftList, readDraftList } from '../../config';
import { formatEntryChange } from '../../entry-change-text';
import { useDeleteJournalEntryMutation, usePostJournalEntryMutation } from '../../hooks';
import {
  getPostedAwayText,
  getPostedToastText,
  toPostedState,
  toRefusedState,
} from './post-outcome';

import type { IJournalEntryDetail } from '@finny/shared';

import type { IEntryOutcomeState } from '../entry-form/entry-outcome';

/**
 * "Xóa" and "Ghi sổ" of a draft on its page (UC 4.2 xóa nháp, UC 4.4). A deleted draft leaves for
 * the drafts tab with the filters it was opened from, and "Back" does not lead to it again. A
 * posting, done or refused, opens the page again with what it found, which the note under the title
 * says; one that ends after the user left the page says it in a toast.
 */
export const useDraftEntryActions = ({
  id,
  version,
}: Pick<IJournalEntryDetail, 'id' | 'version'>) => {
  const { t } = useTranslation('journal');
  const { t: tCommon } = useTranslation('common');
  const { state } = useLocation();
  const navigate = useNavigate();
  const isMounted = useIsMounted();
  const { showToast } = useToast();
  const removal = useDeleteJournalEntryMutation(() => {
    showToast(t('entryActions.deleted'));
    if (isMounted()) void navigate(readDraftList(state), { replace: true });
  });
  /** The version the question is asked about: one saved since is not deleted without being seen. */
  const [askedVersion, setAskedVersion] = useState<number | null>(null);
  const draftList = keepDraftList(state);

  const remove = (): void => {
    if (askedVersion !== null) removal.mutate({ id, version: askedVersion });
  };

  /** The sentence of a failure that needs more than the code of its error. */
  const describeFailure = (error: Error): string =>
    formatEntryChange(t, tCommon, error) ??
    getNoSaveErrorText(error, tCommon, (other) => getWriteErrorText(other, tCommon));

  /** `null` for a refusal that says nothing but that it is one: the note has the words for it. */
  const describePostFailure = (error: Error): string | null => {
    const isUnexplained = isApiError(error) && getErrorTextKey(error) === 'error.unexpected';
    return isUnexplained ? formatEntryChange(t, tCommon, error) : describeFailure(error);
  };

  const openAgain = (outcome: IEntryOutcomeState): void => {
    void navigate(journalEntryPath(id), { replace: true, state: { ...outcome, ...draftList } });
  };
  const posting = usePostJournalEntryMutation({
    onPosted: (posted) => {
      const { entry, notices } = posted;
      const getText = isMounted() ? getPostedToastText : getPostedAwayText;
      const text = getText(t, entry.entryNumber, notices);
      if (text) showToast(text);
      if (isMounted()) openAgain(toPostedState(posted));
    },
    onRefused: (error, asked) => {
      if (isMounted()) {
        openAgain(toRefusedState(error, asked, describePostFailure(error)));
        return;
      }
      const title = isAnswerLost(error) ? 'unknownTitle' : 'refusedTitle';
      showToast(t(`entryActions.outcome.${title}`), 'destructive');
    },
  });

  const post = (): void => {
    posting.mutate({ id, version });
  };

  return {
    /** The tab the draft was opened from, for the form of the draft to hand back. */
    draftList,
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
    deleteError: removal.error ? describeFailure(removal.error) : null,
    post,
    isPosting: posting.isPending,
  };
};
