import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useToast } from '@mindra-ui';

import { journalEntryPath } from '../../config';
import { useCreateJournalEntryMutation, useUpdateJournalEntryMutation } from '../../hooks';
import { getPostedToastText } from '../entry-actions/post-outcome';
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
 * saved all the same: that is not a failed save.
 */
export const useEntrySave = ({ copyOf, draft }: IEntrySaveInput = {}) => {
  const { t } = useTranslation('journal');
  const navigate = useNavigate();
  const { showToast } = useToast();
  const create = useCreateJournalEntryMutation();
  const update = useUpdateJournalEntryMutation();
  const saving = draft ? update : create;

  /** UC 4.2 bước 10, and bước 4 and 5 of "Lưu và ghi sổ". */
  const getToastText = ({ entry, notices, postResult }: ISavedJournalEntry): string | null => {
    // A posting that left the entry "Thiếu tệp" is said by the note on its page instead (D12).
    if (postResult?.posted) return getPostedToastText(t, entry.entryNumber, notices);
    if (postResult) return t('entryForm.savedNotPosted');
    return t(draft ? 'entryForm.saved' : 'entryForm.created');
  };

  const handleSaved = (saved: ISavedJournalEntry): void => {
    const text = getToastText(saved);
    if (text) showToast(text, saved.postResult?.posted === false ? 'destructive' : 'success');
    void navigate(journalEntryPath(saved.entry.id), { state: toEntryOutcomeState(saved) });
  };

  const save = (input: IJournalEntryInput, intent: TEntrySaveIntent): void => {
    const post = intent === 'post' ? { post: true } : {};
    if (draft) {
      const { id, version } = draft;
      update.mutate({ id, input: { ...input, version, ...post } }, { onSuccess: handleSaved });
      return;
    }
    create.mutate({ ...input, ...copyOf, ...post }, { onSuccess: handleSaved });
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
