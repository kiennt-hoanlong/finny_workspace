import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { AccountingRefusal, useBooksRefusalTitle } from '@/features/journal';
import { PayrollImportView } from '@/features/payroll-import';

/** Placeholder rows while the import loads. */
const LOADING_ROWS = 4;

/**
 * The page of one payroll import (FIN-13 UC 4.16 bước 4; design 4.16), for View of FIN-13 at the
 * working company: what the file made, the employees it left out, and the entries to check before
 * the import is posted. Another import is another page: what it holds starts over.
 */
export const PayrollImportPage = () => {
  const { t } = useTranslation('payrollImport');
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
        <PayrollImportView
          key={importId}
          forbidden={<AccountingRefusal />}
          importId={importId}
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
