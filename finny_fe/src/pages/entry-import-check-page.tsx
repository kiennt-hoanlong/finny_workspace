import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate, usePermission } from '@/features/access';
import { EntryCheckView } from '@/features/entry-import';
import { AccountingRefusal, useBooksRefusalTitle } from '@/features/journal';

/** Placeholder rows while the file is checked. */
const LOADING_ROWS = 4;

/**
 * "Kiểm tệp nhập" (FIN-13 UC 4.17 bước 3; design 4.17): what a file of entries makes before
 * anything is made of it. "Tạo" of FIN-13 opens it, and "Ghi sổ", who may read the file but not make
 * the drafts. Another file is another page: the choices made start over.
 */
export const EntryImportCheckPage = () => {
  const { t } = useTranslation('entryImport');
  const { checkId = '' } = useParams();
  const canPost = usePermission(EAuditModule.Fin13, EPermissionAction.Post);
  const action = canPost ? EPermissionAction.Post : EPermissionAction.Create;
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.Create);

  return (
    <section>
      <PageTitle title={t('check.crumb')} />
      <PermissionGate action={action} module={EAuditModule.Fin13} refusalTitle={refusalTitle}>
        <EntryCheckView
          key={checkId}
          checkId={checkId}
          forbidden={<AccountingRefusal />}
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={(failure) => <ErrorState {...failure} />}
        />
      </PermissionGate>
    </section>
  );
};
