import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { ErrorState, ListSkeleton, NotFoundState, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import {
  AccountingRefusal,
  useAccountingLookupsQuery,
  useBooksRefusalTitle,
} from '@/features/journal';
import { EditMisaEntryForm, MissingMisaEntry, useMisaEntryQuery } from '@/features/misa-version';
import { hasErrorCode, useKeptRead } from '@/lib';

import styles from './journal-entry-page.module.css';

/** Placeholder rows while the entry and the lists of the form load. */
const LOADING_ROWS = 6;

/** The entry as the MISA version has it and the lists of the form, once both are here. */
const EditMisaEntryLoader = ({ entryId }: { entryId: string }) => {
  const { t } = useTranslation('misaVersion');
  // What was typed stays on screen, whatever reading either of them again answers.
  const { data: detail, failure } = useKeptRead(useMisaEntryQuery(entryId), {
    isKeptWhenRefused: true,
  });
  const { data: lookups, failure: lookupFailure } = useKeptRead(useAccountingLookupsQuery(), {
    isKeptWhenRefused: true,
  });

  if (detail && lookups) {
    return (
      <>
        <PageTitle title={t('edit.title', { entryNumber: detail.entry.entryNumber })} />
        <EditMisaEntryForm detail={detail} lookups={lookups} />
      </>
    );
  }
  const failed = failure ?? lookupFailure;
  if (!failed) return <ListSkeleton rows={LOADING_ROWS} />;
  const { error, onRetry, requestId } = failed;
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
 * "Sửa bút toán … ở version MISA" (FIN-13 UC 4.18 bước 3; Figma 1680:304636), for "Sửa, hủy bút
 * toán đã ghi sổ" of FIN-13 at the working company.
 */
export const EditMisaEntryPage = () => {
  const { entryId = '' } = useParams();
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.AmendPosted);

  return (
    <section className={styles.page}>
      <PermissionGate
        action={EPermissionAction.AmendPosted}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <EditMisaEntryLoader key={entryId} entryId={entryId} />
      </PermissionGate>
    </section>
  );
};
