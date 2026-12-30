import { useRef } from 'react';

import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';

import { isLeaveAsked, useIsMounted } from '@/lib';
import { useToast } from '@mindra-ui';

import { journalEntryPath, keepDraftList } from '../../config';
import { useCreateJournalEntryMutation, useUpdateJournalEntryMutation } from '../../hooks';
import { getPostedAwayText, getPostedToastText } from '../entry-actions/post-outcome';
import { toEntryOutcomeState } from './entry-outcome';

import type {
  ICreateJournalEntryInput,
  IJournalEntryInput,
  ISavedJournalEntry,
} from '@finny/shared';

/** The buttons of UF-1: "Lưu nháp", "Lưu và ghi sổ". */
export type TEntrySaveIntent = 'draft' | 'post';

interface IEntrySaveInput {
  /** The entry the form was filled from, by "Nhân bản" or "Lập lại bút toán đúng". */
  copyOf?: Pick<ICreateJournalEntryInput, 'copiedFromEntryId' | 'copyKind'>;
  /** The draft the form was filled from, not the one read again since; none for a new entry. */
  draft?: IEntryDraftRef;
}

/** A saved draft and the version the form was filled from (UC 4.2, sửa nháp). */
export interface IEntryDraftRef {
  id: string;
  version: number;
}

/** What `useEntrySave` gives the form: its save, and how the last one went. */
export type TEntrySaving = ReturnType<typeof useEntrySave>;

/**
 * "Lưu nháp" and "Lưu và ghi sổ" of a new entry or of a draft (UC 4.2 bước 8 to 10). A saved entry
 * opens on its own page, which is told what the save found. A draft that could not be posted is
 * saved all the same: that is not a failed save. A form left while it was saving only says that it
 * was saved: nothing opens.
 */
export const useEntrySave = ({ copyOf, draft }: IEntrySaveInput = {}) => {
  const { t } = useTranslation('journal');
  const { state } = useLocation();
  const navigate = useNavigate();
  const isMounted = useIsMounted();
  const { showToast } = useToast();
  /** Of the form that was sent: nothing is asked about what is saved. */
  const releaseForm = useRef<(() => void) | undefined>(undefined);

  /** UC 4.2 bước 10, and bước 4 and 5 of "Lưu và ghi sổ". */
  const getToastText = ({ entry, notices, postResult }: ISavedJournalEntry): string | null => {
    if (postResult?.posted) {
      // Asked "Vẫn rời đi?", the user goes where they were going once this is saved (`LeaveGuard`).
      const isAway = !isMounted() || isLeaveAsked();
      const getText = isAway ? getPostedAwayText : getPostedToastText;
      return getText(t, entry.entryNumber, notices);
    }
    if (postResult) return t('entryForm.savedNotPosted');
    return t(draft ? 'entryForm.saved' : 'entryForm.created');
  };

  const handleSaved = (saved: ISavedJournalEntry): void => {
    const text = getToastText(saved);
    if (text) showToast(text, saved.postResult?.posted === false ? 'destructive' : 'success');
    releaseForm.current?.();
    if (!isMounted()) return;
    void navigate(journalEntryPath(saved.entry.id), {
      state: { ...toEntryOutcomeState(saved), ...keepDraftList(state) },
    });
  };
  const create = useCreateJournalEntryMutation(handleSaved);
  const update = useUpdateJournalEntryMutation(handleSaved);
  const saving = draft ? update : create;

  const save = (input: IJournalEntryInput, intent: TEntrySaveIntent, release: () => void): void => {
    releaseForm.current = release;
    const post = intent === 'post' ? { post: true } : {};
    if (draft) {
      const { id, version } = draft;
      update.mutate({ id, input: { ...input, version, ...post } });
      return;
    }
    create.mutate({ ...input, ...copyOf, ...post });
  };

  return {
    save,
    isSaving: saving.isPending,
    /** The form was saved here once, or is being saved, or was refused. */
    isSent: !saving.isIdle,
    /** Why the last save was refused; `null` once another one is sent. */
    error: saving.error,
  };
};
