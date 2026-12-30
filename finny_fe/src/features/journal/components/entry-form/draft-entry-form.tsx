import { useState } from 'react';

import { EJournalEntryAction, EJournalEntryKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';

import { useHasUnsavedChanges } from '@/lib';
import { buttonVariants, Callout } from '@mindra-ui';

import { journalEntryPath, keepDraftList } from '../../config';
import { EntryMarksContext, EntryMarksNotice } from '../entry-marks';
import { EntryForm } from './entry-form';
import { toAttachmentFiles, toSavedEntryFormValues } from './entry-source';
import { useEntrySave } from './use-entry-save';

import type {
  IAccountingLookups,
  IJournalEntryDetail,
  TJournalEntryImportMark,
} from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TEntryLockedField } from './general-info-card';

/**
 * The draft of a payroll import stays in the month of its import, and a "Phiếu kế toán": the server
 * refuses another posting date or document type (`JOURNAL_ENTRY_IN_PAYROLL_IMPORT`).
 */
const PAYROLL_LOCKED_FIELDS: readonly TEntryLockedField[] = ['postingDate', 'documentTypeId'];

/** Of an entry no line of which came from a file: the same list each time, for the tables below. */
const NO_MARKS: readonly TJournalEntryImportMark[] = [];

/**
 * G2 mục 6: an entry posted meanwhile says the number it was given. A reversal left as a draft from
 * before v0.4.0 can only be read and deleted: a reversal is posted at once now. Lines about pay the
 * reader may not see come as a total, which is not saved in their place (QT-59 d).
 */
const getNotEditableText = (
  t: TFunction<'journal'>,
  { entryNumber, kind, lines }: Pick<IJournalEntryDetail, 'entryNumber' | 'kind' | 'lines'>,
): string => {
  if (entryNumber !== null) return t('entryForm.notEditable.posted', { entryNumber });
  if (kind === EJournalEntryKind.Reversal) return t('entryForm.notEditable.reversal');
  return lines.some(({ payrollMasked }) => payrollMasked)
    ? t('entryForm.notEditable.payrollMasked')
    : t('entryForm.notEditable.body');
};

interface IDraftEntryFormProps {
  /** As it was last read: read again while the form is open. */
  entry: IJournalEntryDetail;
  lookups: IAccountingLookups;
}

/**
 * The form of a draft that was read, or why it is not opened. The form stays with the entry it was
 * filled from: a save sends the version of what is on screen, so that a change by someone else since
 * then refuses the save (`JOURNAL_ENTRY_CHANGED`) instead of being written over.
 */
export const DraftEntryForm = ({ entry, lookups }: IDraftEntryFormProps) => {
  const { t } = useTranslation('journal');
  const { state } = useLocation();
  const hasTyped = useHasUnsavedChanges();
  const [filledFrom] = useState(entry);
  const saving = useEntrySave({ draft: filledFrom });
  const entryPath = journalEntryPath(entry.id);

  // Once something was typed, or a save was sent, the form stays whatever the entry read again since
  // then says: "Lưu và ghi sổ" reads it posted before its save is done, and a save refused tells who
  // posted it first.
  const isKept = hasTyped || saving.isSent;
  if (!entry.allowedActions.includes(EJournalEntryAction.EditDraft) && !isKept) {
    return (
      <Callout title={t('entryForm.notEditable.title')} tone="info">
        <p>{getNotEditableText(t, entry)}</p>
        <Link
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
          state={keepDraftList(state)}
          to={entryPath}
        >
          {t('entryForm.notEditable.back')}
        </Link>
      </Callout>
    );
  }
  return (
    // The marks are those of the entry read last: one is taken off while the form stays as it is.
    <EntryMarksContext value={entry.entryImport?.marks ?? NO_MARKS}>
      <EntryForm
        cancelTo={entryPath}
        defaultValues={toSavedEntryFormValues(filledFrom)}
        initialFiles={toAttachmentFiles(filledFrom)}
        lockedFields={filledFrom.payrollImport ? PAYROLL_LOCKED_FIELDS : undefined}
        lookups={lookups}
        notice={<EntryMarksNotice entry={entry} />}
        saving={saving}
      />
    </EntryMarksContext>
  );
};
