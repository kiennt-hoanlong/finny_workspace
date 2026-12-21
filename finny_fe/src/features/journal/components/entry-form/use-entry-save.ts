import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useToast } from '@mindra-ui';

import { journalEntryPath } from '../../config';
import { useCreateJournalEntryMutation, useUpdateJournalEntryMutation } from '../../hooks';
import { getPostedToastText } from '../entry-actions/post-outcome';
import { getSavedToastKey, toEntryOutcomeState } from './entry-outcome';

import type {
  ICreateJournalEntryInput,
  IJournalEntryInput,
  ISavedJournalEntry,
  IUpdateJournalEntryInput,
} from '@finny/shared';

/** The buttons of UF-1: "Lưu nháp", "Lưu và ghi sổ". */
export type TEntrySaveIntent = 'draft' | 'post';

/** What a form hands over to be saved: the entry, and the basis of a draft reversal. */
type TSavedInput = IJournalEntryInput & Pick<IUpdateJournalEntryInput, 'reversalBasis'>;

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

  const handleSaved = (saved: ISavedJournalEntry): void => {
    const isPosted = saved.postResult?.posted === true;
    const isRefused = saved.postResult?.posted === false;
    // A posting that left the entry "Thiếu tệp" is said by the note on its page instead (D12).
    const text = isPosted
      ? getPostedToastText(t, saved.entry.entryNumber, saved.notices)
      : t(getSavedToastKey(saved));
    if (text) showToast(text, isRefused ? 'destructive' : 'success');
    void navigate(journalEntryPath(saved.entry.id), { state: toEntryOutcomeState(saved) });
  };

  const save = (input: TSavedInput, intent: TEntrySaveIntent): void => {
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
    /** The last save went through: the page it opens is on its way. */
    isSaved: saving.isSuccess,
    /** Why the last save was refused; `null` once another one is sent. */
    error: saving.error,
  };
};
