import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { ErrorState, ListSkeleton, NotFoundState, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { AccountingRefusal, useBooksRefusalTitle, useJournalEntryQuery } from '@/features/journal';
import { ReversalForm, useAmendCheckQuery } from '@/features/journal-amend';
import { hasErrorCode, isApiError } from '@/lib';

import styles from './pages.module.css';

/** Placeholder rows while the entry loads. */
const LOADING_ROWS = 6;

/** The entry and whether it may be reversed, once both are here; the way either was refused. */
const ReversalLoader = ({ entryId }: { entryId: string }) => {
  const { t } = useTranslation('journalAmend');
  const entry = useJournalEntryQuery(entryId);
  const check = useAmendCheckQuery(entryId);
  const failed = [entry, check].find(({ isError }) => isError);

  if (entry.isPending || check.isPending) return <ListSkeleton rows={LOADING_ROWS} />;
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
  // A failed background refetch keeps the page on screen.
  if (!entry.data || !check.data) {
    const handleRetry = (): void => {
      void entry.refetch();
      void check.refetch();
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
      <PageTitle title={t('reverse.title', { entryNumber: entry.data.entryNumber ?? '' })} />
      <ReversalForm check={check.data} entry={entry.data} />
    </>
  );
};

/**
 * "Đảo bút toán" (FIN-13 UC 4.5 luồng ghi đảo; Figma 738:43414), for Post of FIN-13 at the
 * working company: a reversal is posted as soon as it is made.
 */
export const ReverseJournalEntryPage = () => {
  const { entryId = '' } = useParams();
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.Post);

  return (
    <section className={styles.section}>
      <PermissionGate
        action={EPermissionAction.Post}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <ReversalLoader key={entryId} entryId={entryId} />
      </PermissionGate>
    </section>
  );
};
