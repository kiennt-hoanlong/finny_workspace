import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { ErrorState, ListSkeleton, NotFoundState, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import {
  AccountingRefusal,
  useAccountingLookupsQuery,
  useBooksRefusalTitle,
  useJournalEntryQuery,
} from '@/features/journal';
import { AmendEntryForm, useAmendCheckQuery } from '@/features/journal-amend';
import { hasErrorCode, isApiError } from '@/lib';

import styles from './journal-entry-page.module.css';

/** Placeholder rows while the entry and the lists of the form load. */
const LOADING_ROWS = 6;

/** The entry, whether it may be amended and the lists of the form, once all are here. */
const AmendLoader = ({ entryId }: { entryId: string }) => {
  const { t } = useTranslation('journalAmend');
  const entry = useJournalEntryQuery(entryId);
  const check = useAmendCheckQuery(entryId);
  const lookups = useAccountingLookupsQuery();
  const failed = [entry, check, lookups].find(({ isError }) => isError);

  if (entry.isPending || check.isPending || lookups.isPending) {
    return <ListSkeleton rows={LOADING_ROWS} />;
  }
  // BAD_REQUEST: the id in the address cannot name an entry at all.
  if (
    hasErrorCode(
      failed?.error,
      EApiErrorCode.JournalEntryNotFound,
      EApiErrorCode.NotFound,
      EApiErrorCode.BadRequest,
    )
  ) {
    return <NotFoundState />;
  }
  if (hasErrorCode(failed?.error, EApiErrorCode.PermissionDenied, EApiErrorCode.Forbidden)) {
    return <AccountingRefusal />;
  }
  // A failed background refetch keeps the form on screen.
  if (!entry.data || !check.data || !lookups.data) {
    const handleRetry = (): void => {
      void entry.refetch();
      void check.refetch();
      void lookups.refetch();
    };
    return (
      <ErrorState
        onRetry={handleRetry}
        requestId={isApiError(failed?.error) ? failed.error.requestId : undefined}
      />
    );
  }

  return (
    <>
      <PageTitle title={t('amend.title', { entryNumber: entry.data.entryNumber ?? '' })} />
      <AmendEntryForm check={check.data} entry={entry.data} lookups={lookups.data} />
    </>
  );
};

/**
 * "Sửa bút toán" of a posted entry (FIN-13 UC 4.5, QT-19; Figma 1475:208508), for "Sửa, hủy bút
 * toán đã ghi sổ" of FIN-13 at the working company (QT-61).
 */
export const AmendJournalEntryPage = () => {
  const { entryId = '' } = useParams();
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.AmendPosted);

  return (
    <section className={styles.page}>
      <PermissionGate
        action={EPermissionAction.AmendPosted}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <AmendLoader key={entryId} entryId={entryId} />
      </PermissionGate>
    </section>
  );
};
