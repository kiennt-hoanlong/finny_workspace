import { isApiError } from '@/lib';

import { useAccountingLookupsQuery, useJournalEntryQuery } from '../../hooks';
import { DraftEntryForm } from './draft-entry-form';

import type { IJournalEntryDetail } from '@finny/shared';
import type { ReactNode } from 'react';

interface IEditEntryFormProps {
  entryId: string;
  /** Shown while the draft and the catalogues of the form load. */
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
  /** The lines of a draft reversal, which are only shown: the table of the page of an entry. */
  renderLines: (entry: IJournalEntryDetail) => ReactNode;
}

/**
 * The form of a saved draft (UC 4.2, sửa nháp), filled as it was saved. An entry that is no longer
 * a draft, or that the user may not change, is not opened: the page says so and leads back to it.
 */
export const EditEntryForm = ({
  entryId,
  loading,
  renderError,
  renderLines,
}: IEditEntryFormProps) => {
  const lookups = useAccountingLookupsQuery();
  const entry = useJournalEntryQuery(entryId);
  // Only a first reading: when a later one fails, what is typed stays on screen.
  const failed = [lookups, entry].find((query) => query.isLoadingError);

  if (failed) {
    const requestId = isApiError(failed.error) ? failed.error.requestId : undefined;
    const handleRetry = (): void => {
      void failed.refetch();
    };
    return renderError({ onRetry: handleRetry, requestId });
  }
  if (!lookups.data || !entry.data) return loading;
  return (
    <DraftEntryForm
      key={entry.data.id}
      entry={entry.data}
      lookups={lookups.data}
      renderLines={renderLines}
    />
  );
};
