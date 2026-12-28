import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { ErrorState, ListSkeleton, NotFoundState, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import {
  NEW_VOUCHER_TYPE_SEGMENT,
  useVoucherTypeQuery,
  VoucherTypeDetail,
} from '@/features/voucher-type';
import { hasErrorCode, useKeptRead } from '@/lib';

import { AccountingRefusal } from './accounting-refusal';
import styles from './admin-page.module.css';
import { useCatalogRefusalTitle } from './use-catalog-refusal-title';

const LOADING_ROWS = 3;

/** The type named by the route, once it is here. */
const VoucherTypeContent = ({ id }: { id: string }) => {
  const { data: type, failure } = useKeptRead(useVoucherTypeQuery(id));
  const error = failure?.error;

  // BAD_REQUEST: the id in the URL is not a UUID, so no such type can exist.
  if (hasErrorCode(error, EApiErrorCode.NotFound, EApiErrorCode.BadRequest)) {
    return <NotFoundState />;
  }
  if (hasErrorCode(error, EApiErrorCode.PermissionDenied, EApiErrorCode.Forbidden)) {
    return <AccountingRefusal />;
  }
  if (failure) {
    return <ErrorState error={error} onRetry={failure.onRetry} requestId={failure.requestId} />;
  }
  if (!type) return <ListSkeleton rows={LOADING_ROWS} />;

  return (
    <>
      <PageTitle title={type.name} />
      {/* Another type is another form: it starts over. */}
      <VoucherTypeDetail key={type.id} type={type} />
    </>
  );
};

/** "Thêm loại chứng từ" (4.10 bước 2), for Create of FIN-02. */
const NewVoucherType = () => {
  const { t } = useTranslation('voucherType');
  const refusalTitle = useCatalogRefusalTitle();

  return (
    <PermissionGate
      action={EPermissionAction.Create}
      module={EAuditModule.Fin02}
      refusalTitle={refusalTitle}
    >
      <PageTitle title={t('page.addTitle')} />
      <VoucherTypeDetail type={null} />
    </PermissionGate>
  );
};

/**
 * "Danh mục › Loại chứng từ › PC" (FIN-02 UC 4.10, Figma 673:155700), or the same form empty on
 * "Thêm loại chứng từ", for View of FIN-02 at the working company.
 */
export const VoucherTypePage = () => {
  const { id = '' } = useParams();
  const refusalTitle = useCatalogRefusalTitle();

  return (
    <section className={styles.page}>
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin02}
        refusalTitle={refusalTitle}
      >
        {id === NEW_VOUCHER_TYPE_SEGMENT ? <NewVoucherType /> : <VoucherTypeContent id={id} />}
      </PermissionGate>
    </section>
  );
};
