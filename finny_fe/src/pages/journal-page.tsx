import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { AccountingRefusal, useBooksRefusalTitle } from '@/features/journal';
import {
  BookTabs,
  GeneralJournal,
  GeneralJournalHeader,
  GeneralJournalPrintButton,
  GeneralJournalToolbar,
  LedgerIncidentBanner,
  MisaExportButton,
  MisaExportHistory,
} from '@/features/journal-book';
import { MisaClosingButton } from '@/features/misa-version';

import styles from './pages.module.css';

/** Placeholder rows while the first page of the journal loads. */
const LOADING_ROWS = 8;

/**
 * "Sổ Nhật ký chung" (FIN-13 UC 4.7 bước 2; Figma 738:45410), the first tab of "Sổ sách", for View
 * of FIN-13 at the working company.
 */
export const JournalPage = () => {
  const { t } = useTranslation('journalBook');
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.View);

  return (
    <section className={styles.section}>
      <PageTitle title={t('journal.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <GeneralJournalHeader
          actions={
            <>
              <GeneralJournalPrintButton />
              <MisaExportButton />
              <MisaClosingButton />
            </>
          }
        />
        <LedgerIncidentBanner />
        <BookTabs />
        <GeneralJournalToolbar />
        <GeneralJournal
          forbidden={<AccountingRefusal />}
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
        <MisaExportHistory />
      </PermissionGate>
    </section>
  );
};
