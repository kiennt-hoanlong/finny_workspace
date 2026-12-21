import { useState } from 'react';

import { EJournalEntryAction, EJournalEntryKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { buttonVariants, Callout } from '@mindra-ui';

import { journalEntryPath } from '../../config';
import { EntryForm } from './entry-form';
import { toAttachmentFiles, toSavedEntryFormValues } from './entry-source';
import { ReversalDraftForm } from './reversal-draft-form';
import { useEntrySave } from './use-entry-save';

import type { IAccountingLookups, IJournalEntryDetail, IJournalEntryLine } from '@finny/shared';
import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';

/** G2 mục 6: an entry posted meanwhile says the number it was given. */
const getNotEditableText = (
  t: TFunction<'journal'>,
  { entryNumber }: Pick<IJournalEntryDetail, 'entryNumber'>,
): string =>
  entryNumber === null
    ? t('entryForm.notEditable.body')
    : t('entryForm.notEditable.posted', { entryNumber });

interface IDraftEntryFormProps {
  /** As it was last read: read again while the form is open. */
  entry: IJournalEntryDetail;
  lookups: IAccountingLookups;
  renderLines: (lines: IJournalEntryLine[]) => ReactNode;
}

/**
 * The form of a draft that was read, or why it is not opened. The form stays with the entry it was
 * filled from: a save sends the version of what is on screen, so that a change by someone else since
 * then refuses the save (`JOURNAL_ENTRY_STALE`) instead of being written over.
 */
export const DraftEntryForm = ({ entry, lookups, renderLines }: IDraftEntryFormProps) => {
  const { t } = useTranslation('journal');
  const [filledFrom] = useState(entry);
  const saving = useEntrySave({ draft: filledFrom });
  const entryPath = journalEntryPath(entry.id);

  // "Lưu và ghi sổ" reads the entry again, posted, before its save is done: the form stays open
  // until the save leads to the entry's page.
  const isSavedHere = saving.isSaving || saving.isSaved;
  if (!entry.allowedActions.includes(EJournalEntryAction.EditDraft) && !isSavedHere) {
    return (
      <Callout title={t('entryForm.notEditable.title')} tone="info">
        <p>{getNotEditableText(t, entry)}</p>
        <Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to={entryPath}>
          {t('entryForm.notEditable.back')}
        </Link>
      </Callout>
    );
  }
  if (filledFrom.kind === EJournalEntryKind.Reversal) {
    return (
      <ReversalDraftForm
        cancelTo={entryPath}
        entry={filledFrom}
        renderLines={renderLines}
        saving={saving}
      />
    );
  }
  return (
    <EntryForm
      cancelTo={entryPath}
      defaultValues={toSavedEntryFormValues(filledFrom)}
      initialFiles={toAttachmentFiles(filledFrom)}
      lookups={lookups}
      saving={saving}
    />
  );
};
