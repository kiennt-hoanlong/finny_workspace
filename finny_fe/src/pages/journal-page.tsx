import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { AccountingRefusal } from '@/features/journal';
import {
  BookPageHeader,
  BookTabs,
  GeneralJournal,
  GeneralJournalToolbar,
  LedgerIncidentBanner,
} from '@/features/journal-book';

import styles from './pages.module.css';

/** Placeholder rows while the first page of the journal loads. */
const LOADING_ROWS = 8;

/** The form of Thông tư 99 the general journal follows. */
const JOURNAL_FORM = 'S03a-DN';

/**
 * "Sổ Nhật ký chung" (FIN-13 UC 4.7 bước 2; Figma 738:45410), the first tab of "Sổ sách", for View
 * of FIN-13 at the working company.
 */
export const JournalPage = () => {
  const { t } = useTranslation('journalBook');

  return (
    <section className={styles.section}>
      <PageTitle title={t('journal.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        fallback={<AccountingRefusal />}
        module={EAuditModule.Fin13}
      >
        <BookPageHeader formCode={JOURNAL_FORM} title={t('journal.title')} />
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
      </PermissionGate>
    </section>
  );
};
