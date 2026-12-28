import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { ErrorState, ListSkeleton, NotFoundState, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { AccountingRefusal, useBooksRefusalTitle, useJournalEntryQuery } from '@/features/journal';
import { JournalEntryDetail } from '@/features/journal-book';
import { hasErrorCode, isApiError } from '@/lib';

import { JOURNAL_ENTRY_SLOTS } from './journal-entry-slots';
import styles from './pages.module.css';

/** Placeholder rows while the entry loads. */
const LOADING_ROWS = 6;

/** The entry named by the address, once it is here; the way the backend refused it, if it did. */
const JournalEntryLoader = ({ entryId }: { entryId: string }) => {
  const { t } = useTranslation('journalBook');
  const { data: entry, error, isPending, refetch } = useJournalEntryQuery(entryId);

  if (isPending) return <ListSkeleton rows={LOADING_ROWS} />;
  // BAD_REQUEST: the id in the address cannot name an entry at all.
  if (
    hasErrorCode(
      error,
      EApiErrorCode.JournalEntryNotFound,
      EApiErrorCode.NotFound,
      EApiErrorCode.BadRequest,
    )
  ) {
    return <NotFoundState />;
  }
  if (hasErrorCode(error, EApiErrorCode.PermissionDenied, EApiErrorCode.Forbidden)) {
    return <AccountingRefusal />;
  }
  // A failed background refetch keeps showing the entry already on screen.
  if (!entry) {
    const handleRetry = (): void => {
      void refetch();
    };
    return (
      <ErrorState
        onRetry={handleRetry}
        requestId={isApiError(error) ? error.requestId : undefined}
      />
    );
  }

  return (
    <>
      <PageTitle title={entry.entryNumber ?? t('entry.breadcrumb')} />
      <JournalEntryDetail entry={entry} slots={JOURNAL_ENTRY_SLOTS} />
    </>
  );
};

/**
 * The page of one entry of the journal, in every status (FIN-13 UC 4.7 bước 9; Figma
 * 1475:262667), for View of FIN-13 at the working company. The other flows plug their buttons and
 * cards in through `JOURNAL_ENTRY_SLOTS`.
 */
export const JournalEntryPage = () => {
  const { entryId = '' } = useParams();
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.View);

  return (
    <section className={styles.section}>
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <JournalEntryLoader key={entryId} entryId={entryId} />
      </PermissionGate>
    </section>
  );
};
