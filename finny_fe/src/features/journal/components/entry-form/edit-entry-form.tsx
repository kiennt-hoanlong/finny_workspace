import { EJournalEntryAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { isApiError } from '@/lib';
import { buttonVariants, Callout } from '@mindra-ui';

import { journalEntryPath } from '../../config';
import { useAccountingLookupsQuery, useJournalEntryQuery } from '../../hooks';
import { EntryForm } from './entry-form';
import { toAttachmentFiles, toSavedEntryFormValues } from './entry-source';
import { useEntrySave } from './use-entry-save';

import type { IJournalEntryDetail } from '@finny/shared';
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

interface IEditEntryFormProps {
  entryId: string;
  /** Shown while the draft and the catalogues of the form load. */
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

/**
 * The form of a saved draft (UC 4.2, sửa nháp), filled as it was saved. An entry that is no longer
 * a draft, or that the user may not change, is not opened: the page says so and leads back to it.
 */
export const EditEntryForm = ({ entryId, loading, renderError }: IEditEntryFormProps) => {
  const { t } = useTranslation('journal');
  const lookups = useAccountingLookupsQuery();
  const entry = useJournalEntryQuery(entryId);
  const saving = useEntrySave({
    draft: entry.data ? { id: entry.data.id, version: entry.data.version } : undefined,
  });
  const failed = [lookups, entry].find((query) => query.isError);

  if (failed) {
    const requestId = isApiError(failed.error) ? failed.error.requestId : undefined;
    const handleRetry = (): void => {
      void failed.refetch();
    };
    return renderError({ onRetry: handleRetry, requestId });
  }
  if (!lookups.data || !entry.data) return loading;
  const draft = entry.data;
  const entryPath = journalEntryPath(draft.id);

  // "Lưu và ghi sổ" reads the entry again, posted, before its save is done: the form stays open
  // until the save leads to the entry's page.
  const isSavedHere = saving.isSaving || saving.isSaved;
  if (!draft.allowedActions.includes(EJournalEntryAction.EditDraft) && !isSavedHere) {
    return (
      <Callout title={t('entryForm.notEditable.title')} tone="info">
        <p>{getNotEditableText(t, draft)}</p>
        <Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to={entryPath}>
          {t('entryForm.notEditable.back')}
        </Link>
      </Callout>
    );
  }
  return (
    <EntryForm
      cancelTo={entryPath}
      defaultValues={toSavedEntryFormValues(draft)}
      initialFiles={toAttachmentFiles(draft)}
      lookups={lookups.data}
      saving={saving}
    />
  );
};
