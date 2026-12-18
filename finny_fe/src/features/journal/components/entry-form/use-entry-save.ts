import { EJournalEntryInputMode } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useToast } from '@mindra-ui';

import { journalEntryPath } from '../../config';
import { useCreateJournalEntryMutation, useUpdateJournalEntryMutation } from '../../hooks';
import { getPostedToastText } from '../entry-actions/post-outcome';
import { toJournalEntryInput } from './entry-input';
import { getSavedToastKey, toEntryOutcomeState } from './entry-outcome';

import type { ICreateJournalEntryInput, ISavedJournalEntry } from '@finny/shared';

import type { TEntryFormValues } from '../../form-schemas';
import type { IAttachmentFile } from '../pickers';
import type { TEntryFormApi, TEntryLinesApi } from './use-entry-lines';
import type { TEntryPairsApi } from './use-entry-pairs';

interface IEntrySaveInput {
  form: TEntryFormApi;
  lines: TEntryLinesApi;
  pairs: TEntryPairsApi;
  /** The number the form shows as expected, sent along so posting can say another one was given. */
  expectedDocumentNumber: string | null;
  files: IAttachmentFile[];
  /** The entry the form was filled from, by "Nhân bản" or "Lập lại bút toán đúng". */
  copyOf?: Pick<ICreateJournalEntryInput, 'copiedFromEntryId' | 'copyKind'>;
  /** The draft the form changes, as it was read; none for a new entry. */
  draft?: IEntryDraftRef;
}

/** A saved draft and the version the form was filled from (UC 4.2, sửa nháp). */
export interface IEntryDraftRef {
  id: string;
  version: number;
}

/**
 * "Lưu nháp" and "Lưu và ghi sổ" of a new entry or of a draft (UC 4.2 bước 8 to 10). A saved entry
 * opens on its own page, which is told what the save found. A draft that could not be posted is
 * saved all the same: that is not a failed save.
 */
export const useEntrySave = ({
  form,
  lines,
  pairs,
  expectedDocumentNumber,
  files,
  copyOf,
  draft,
}: IEntrySaveInput) => {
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

  const send =
    (shouldPost: boolean) =>
    (values: TEntryFormValues): void => {
      // Only the rows of the way chosen are sent, so only those are moved up.
      const rows =
        values.inputMode === EJournalEntryInputMode.Pair
          ? { pairs: pairs.compact() }
          : { lines: lines.compact() };
      const input = toJournalEntryInput({ ...values, ...rows }, { expectedDocumentNumber, files });
      const post = shouldPost ? { post: true } : {};
      if (draft) {
        const { id, version } = draft;
        update.mutate({ id, input: { ...input, version, ...post } }, { onSuccess: handleSaved });
        return;
      }
      create.mutate({ ...input, ...copyOf, ...post }, { onSuccess: handleSaved });
    };

  return {
    saveDraft: form.handleSubmit(send(false)),
    saveAndPost: form.handleSubmit(send(true)),
    isSaving: saving.isPending,
    /** Why the last save was refused; `null` once another one is sent. */
    error: saving.error,
  };
};
