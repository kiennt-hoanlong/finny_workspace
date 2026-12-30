import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { EntryImportsView } from '@/features/entry-import';
import { AccountingRefusal, useBooksRefusalTitle } from '@/features/journal';

/** Placeholder rows while the imports load. */
const LOADING_ROWS = 4;

/**
 * "Bút toán nhập bù" (FIN-13 UC 4.17 bước 1; design 4.17), for View of FIN-13 at the working
 * company: the files of entries taken in for the months before the cut-over, and the way to take
 * one in.
 */
export const EntryImportsPage = () => {
  const { t } = useTranslation('entryImport');
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.View);

  return (
    <section>
      <PageTitle title={t('list.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <EntryImportsView
          forbidden={<AccountingRefusal />}
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={(failure) => <ErrorState {...failure} />}
        />
      </PermissionGate>
    </section>
  );
};
