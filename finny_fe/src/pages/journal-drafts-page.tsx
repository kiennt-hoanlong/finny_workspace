import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { AccountingRefusal, useBooksRefusalTitle } from '@/features/journal';
import {
  BookTabs,
  CancelledEntriesPrintButton,
  DraftEntries,
  DraftEntriesToolbar,
  GeneralJournalHeader,
  LedgerIncidentBanner,
} from '@/features/journal-book';

import styles from './pages.module.css';

/** Placeholder rows while the first page of the list loads. */
const LOADING_ROWS = 8;

/**
 * The tab "Bút toán nháp và đã hủy" of "Sổ sách" (FIN-13 UC 4.7; Figma 1475:254875): the entries
 * the books do not show, for View of FIN-13 at the working company. It keeps the head of the
 * general journal, as the design draws it.
 */
export const JournalDraftsPage = () => {
  const { t } = useTranslation('journalBook');
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.View);

  return (
    <section className={styles.section}>
      <PageTitle title={t('drafts.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <GeneralJournalHeader actions={<CancelledEntriesPrintButton />} />
        <LedgerIncidentBanner />
        <BookTabs />
        <DraftEntriesToolbar />
        <DraftEntries
          forbidden={<AccountingRefusal />}
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
