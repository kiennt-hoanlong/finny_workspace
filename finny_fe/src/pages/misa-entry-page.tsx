import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { ErrorState, ListSkeleton, NotFoundState, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { AccountingRefusal, useBooksRefusalTitle } from '@/features/journal';
import { MisaEntryDetail, MissingMisaEntry, useMisaEntryQuery } from '@/features/misa-version';
import { hasErrorCode, useKeptRead } from '@/lib';

import styles from './pages.module.css';

/** Placeholder rows while the entry loads. */
const LOADING_ROWS = 6;

/** The entry named by the address as the MISA version has it, once it is here. */
const MisaEntryLoader = ({ entryId }: { entryId: string }) => {
  const { t } = useTranslation('journalBook');
  const { data: detail, failure } = useKeptRead(useMisaEntryQuery(entryId));

  if (detail) {
    return (
      <>
        <PageTitle title={detail.entry.entryNumber ?? t('entry.breadcrumb')} />
        <MisaEntryDetail detail={detail} />
      </>
    );
  }
  if (!failure) return <ListSkeleton rows={LOADING_ROWS} />;
  const { error, onRetry, requestId } = failure;
  if (hasErrorCode(error, EApiErrorCode.MisaEntryNotFound)) {
    return <MissingMisaEntry entryNumber={error.mentions[0]} />;
  }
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
  return <ErrorState onRetry={onRetry} requestId={requestId} />;
};

/**
 * An entry of the books in their MISA version (FIN-13 UC 4.18 bước 2, UC 4.20; Figma 1680:304636),
 * for View of FIN-13 at the working company.
 */
export const MisaEntryPage = () => {
  const { entryId = '' } = useParams();
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.View);

  return (
    <section className={styles.section}>
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <MisaEntryLoader key={entryId} entryId={entryId} />
      </PermissionGate>
    </section>
  );
};
