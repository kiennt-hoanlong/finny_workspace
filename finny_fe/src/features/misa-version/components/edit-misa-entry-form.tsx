import { useState } from 'react';

import { EDocumentNumberSource, EMisaEntryAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation } from 'react-router';

import {
  EntryFormHeader,
  JournalEntryForm,
  misaEntryPath,
  showOnScreen,
  toAttachmentFiles,
  toSavedEntryFormValues,
} from '@/features/journal';
import { Button, buttonVariants, Callout } from '@mindra-ui';

import { useEditMisaEntry } from './use-edit-misa-entry';

import type { IAccountingLookups, IJournalEntry, IMisaEntryDetail } from '@finny/shared';

import type { TEntryFormValues } from '@/features/journal';

/** The number shows as the entry has it, whatever gave it to the original. */
const toFormValues = (entry: IJournalEntry): TEntryFormValues => ({
  ...toSavedEntryFormValues(entry),
  documentNumberSource: EDocumentNumberSource.Manual,
});

interface IEditMisaEntryFormProps {
  detail: IMisaEntryDetail;
  lookups: IAccountingLookups;
}

/**
 * "Sửa bút toán BT-… ở version MISA" (UC 4.18 bước 3; Figma 1680:304636): the form of the entry as
 * the MISA version has it, but its number and its company. No reason is asked, and the period may be
 * locked.
 *
 * `detail` is read again while the form is open. The form stays with what it was filled from, whatever
 * is read then: after a change by someone else, "Lưu" is refused and the user reloads (4d).
 */
export const EditMisaEntryForm = ({ detail, lookups }: IEditMisaEntryFormProps) => {
  const { t } = useTranslation('misaVersion');
  const { state } = useLocation();
  const [filledFrom] = useState(detail);
  const { save: send, isPending, saveError, noticeText } = useEditMisaEntry(filledFrom);
  const { entry, allowedActions } = filledFrom;
  const backTo = misaEntryPath(entry.id);

  // An old link, or two versions to choose from first: the page of the entry shows what may be done.
  if (!allowedActions.includes(EMisaEntryAction.Edit)) {
    return <Navigate replace state={state} to={backTo} />;
  }

  return (
    <>
      <EntryFormHeader title={t('edit.title', { entryNumber: entry.entryNumber })} />
      <JournalEntryForm<'edit'>
        isMisaVersion
        amendedEntryId={entry.id}
        defaultValues={toFormValues(entry)}
        initialFiles={toAttachmentFiles(entry)}
        isSaving={isPending}
        lookups={lookups}
        onSave={(input, _intent, release) => send(input, release)}
        saveError={saveError}
        submitIntent="edit"
        notice={
          noticeText ? (
            <Callout ref={showOnScreen} title={t('edit.failed')} tone="destructive">
              {noticeText}
            </Callout>
          ) : null
        }
        renderActions={({ save, isBusy }) => (
          <>
            <Link className={buttonVariants({ variant: 'outline' })} state={state} to={backTo}>
              {t('edit.cancel')}
            </Link>
            <Button disabled={isBusy} onClick={save('edit')}>
              {isBusy ? t('edit.pending') : t('edit.submit')}
            </Button>
          </>
        )}
      />
    </>
  );
};
