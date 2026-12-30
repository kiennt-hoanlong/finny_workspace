import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { EntryImportView } from '@/features/entry-import';
import { AccountingRefusal, useBooksRefusalTitle } from '@/features/journal';

/** Placeholder rows while the import loads. */
const LOADING_ROWS = 4;

/**
 * The page of one import of entries (FIN-13 UC 4.17 bước 4; design 4.17), for View of FIN-13 at the
 * working company: what the file made, the documents it left out, and the entries to check before
 * the import is posted. Another import is another page: what it holds starts over.
 */
export const EntryImportPage = () => {
  const { t } = useTranslation('entryImport');
  const { importId = '' } = useParams();
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.View);

  return (
    <section>
      <PageTitle title={t('list.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <EntryImportView
          key={importId}
          forbidden={<AccountingRefusal />}
          importId={importId}
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={(failure) => <ErrorState {...failure} />}
        />
      </PermissionGate>
    </section>
  );
};
