import { EJournalEntryAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { isApiError } from '@/lib';
import { buttonVariants, Callout } from '@mindra-ui';

import { journalEntryPath } from '../../config';
import { useAccountingLookupsQuery, useJournalEntryQuery } from '../../hooks';
import { EntryForm } from './entry-form';
import { toDraftFormValues } from './entry-source';

import type { ReactNode } from 'react';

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

  if (!draft.allowedActions.includes(EJournalEntryAction.EditDraft)) {
    return (
      <Callout title={t('entryForm.notEditable.title')} tone="info">
        <p>{t('entryForm.notEditable.body')}</p>
        <Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to={entryPath}>
          {t('entryForm.notEditable.back')}
        </Link>
      </Callout>
    );
  }
  return (
    <EntryForm
      cancelTo={entryPath}
      defaultValues={toDraftFormValues(draft)}
      draft={{ id: draft.id, version: draft.version }}
      lookups={lookups.data}
      initialFiles={draft.attachments.map(({ storedFileId, fileName, byteSize }) => ({
        storedFileId,
        fileName,
        byteSize,
      }))}
    />
  );
};
