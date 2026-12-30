import { JOURNAL_DRAFTS_PATH } from '../../config';
import { CreateOnlyNotice, EntryFormActions } from './entry-form-actions';
import { JournalEntryForm } from './journal-entry-form';

import type { IAccountingLookups } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TEntryFormValues } from '../../form-schemas';
import type { IAttachmentFile } from '../pickers';
import type { TEntryLockedField } from './general-info-card';
import type { TEntrySaveIntent, TEntrySaving } from './use-entry-save';

interface IEntryFormProps {
  lookups: IAccountingLookups;
  /** What the form opens with: a new entry, or one filled from another. */
  defaultValues: TEntryFormValues;
  /**
   * `useEntrySave` of the page, not of the form: a draft saved and posted is read again as posted
   * before the save is done, and the edit page then closes the form while the save still leads on.
   */
  saving: TEntrySaving;
  /** The draft it is the form of; left out for a new entry. */
  draftId?: string;
  /** The files the draft already has. */
  initialFiles?: IAttachmentFile[];
  /** Boxes kept as the draft has them. */
  lockedFields?: readonly TEntryLockedField[];
  /** At the top of the form: what is to be known of this draft. */
  notice?: ReactNode;
  /** Where "Hủy" leads: the page of the draft, or the list of drafts for a new entry. */
  cancelTo?: string;
}

/**
 * "Thêm bút toán" and "Sửa bút toán nháp" of design 4.2: the form, then "Hủy", "Lưu và ghi sổ" for
 * who may post, and "Lưu nháp".
 */
export const EntryForm = ({
  lookups,
  defaultValues,
  saving,
  draftId,
  initialFiles,
  lockedFields,
  notice,
  cancelTo = JOURNAL_DRAFTS_PATH,
}: IEntryFormProps) => (
  <JournalEntryForm<TEntrySaveIntent>
    defaultValues={defaultValues}
    draftId={draftId}
    initialFiles={initialFiles}
    isSaving={saving.isSaving}
    lockedFields={lockedFields}
    lookups={lookups}
    onSave={saving.save}
    saveError={saving.error}
    submitIntent="draft"
    notice={
      <>
        <CreateOnlyNotice />
        {notice}
      </>
    }
    renderActions={({ save, ...waiting }) => (
      <EntryFormActions cancelTo={cancelTo} onSaveAndPost={save('post')} {...waiting} />
    )}
  />
);
