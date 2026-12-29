import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { EditEntryForm, EntryFormHeader, useBooksRefusalTitle } from '@/features/journal';
import { EntryLinesTable } from '@/features/journal-book';

import styles from './journal-entry-page.module.css';

/** Placeholder rows while the draft and the lists of the form load. */
const LOADING_ROWS = 6;

/** "Sửa bút toán nháp" (FIN-13 UC 4.2), for Update of FIN-13 at the working company. */
export const EditJournalEntryPage = () => {
  const { t } = useTranslation('journal');
  const { entryId = '' } = useParams();
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.Update);

  return (
    <section className={styles.page}>
      <PageTitle title={t('entryForm.editTitle')} />
      <PermissionGate
        action={EPermissionAction.Update}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <EntryFormHeader crumb={t('entryForm.editTitle')} title={t('entryForm.editTitle')} />
        <EditEntryForm
          entryId={entryId}
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
          renderLines={({ currencyCode, lines }) => (
            <EntryLinesTable currencyCode={currencyCode} lines={lines} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
