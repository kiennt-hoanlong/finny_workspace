import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { NotFoundState, PageTitle } from '@/components/common';
import { PermissionGate, usePermission } from '@/features/access';
import {
  NEW_VOUCHER_TYPE_SEGMENT,
  useVoucherTypeQuery,
  VoucherTypeDetail,
} from '@/features/voucher-type';
import { hasErrorCode } from '@/lib';
import { Skeleton } from '@mindra-ui';

import { AccountingRefusal } from './accounting-refusal';
import styles from './admin-page.module.css';

/** The type named by the route, once it is here. */
const VoucherTypeContent = ({ id }: { id: string }) => {
  const { data: type, error, isPending } = useVoucherTypeQuery(id);

  if (isPending) return <Skeleton aria-busy="true" className={styles.skeleton} />;
  // BAD_REQUEST: the id in the URL is not a UUID, so no such type can exist.
  if (hasErrorCode(error, EApiErrorCode.NotFound, EApiErrorCode.BadRequest)) {
    return <NotFoundState />;
  }
  if (hasErrorCode(error, EApiErrorCode.PermissionDenied, EApiErrorCode.Forbidden)) {
    return <AccountingRefusal />;
  }
  // A failed background refetch keeps showing the type already on screen.
  if (!type) throw error;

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
  const canCreate = usePermission(EAuditModule.Fin02, EPermissionAction.Create);

  if (!canCreate) return <AccountingRefusal />;
  return (
    <>
      <PageTitle title={t('page.addTitle')} />
      <VoucherTypeDetail type={null} />
    </>
  );
};

/**
 * "Danh mục › Loại chứng từ › PC" (FIN-02 UC 4.10, Figma 673:155700), or the same form empty on
 * "Thêm loại chứng từ", for View of FIN-02 at the working company.
 */
export const VoucherTypePage = () => {
  const { id = '' } = useParams();

  return (
    <section className={styles.page}>
      <PermissionGate
        action={EPermissionAction.View}
        fallback={<AccountingRefusal />}
        module={EAuditModule.Fin02}
      >
        {id === NEW_VOUCHER_TYPE_SEGMENT ? <NewVoucherType /> : <VoucherTypeContent id={id} />}
      </PermissionGate>
    </section>
  );
};
