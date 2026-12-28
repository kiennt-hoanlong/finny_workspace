import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { EntryFormHeader, NewEntryForm, useBooksRefusalTitle } from '@/features/journal';

import styles from './journal-entry-page.module.css';

/** Placeholder rows while the lists of the form load. */
const LOADING_ROWS = 6;

/** "Thêm bút toán" (FIN-13 UC 4.2, Figma 736:290155), for Create of FIN-13 at the working company. */
export const NewJournalEntryPage = () => {
  const { t } = useTranslation('journal');
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.Create);

  return (
    <section className={styles.page}>
      <PageTitle title={t('entryForm.title')} />
      <PermissionGate
        action={EPermissionAction.Create}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <EntryFormHeader title={t('entryForm.title')} />
        <NewEntryForm
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
