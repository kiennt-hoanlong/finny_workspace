import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { NotFoundState, PageTitle } from '@/components/common';
import { usePermission } from '@/features/access';
import {
  PartnerBreadcrumb,
  PartnerCodeChangeView,
  usePartnerCodeChangeQuery,
} from '@/features/partner';
import { hasErrorCode } from '@/lib';
import { Skeleton } from '@mindra-ui';

import styles from './partner-page.module.css';

/**
 * FIN-03 design 4.10 "Đổi mã đối tác" (Figma 383:23986): the page of one request to change a
 * partner's code. The link in the Lark message opens it, and so do the notice on the partner
 * page and "Gửi duyệt".
 *
 * Opening it needs no cell of FIN-03 (Q21): the CEO who approves may not see the partner
 * directory. Only a viewer who may open the list gets the breadcrumb back to it (UC 4.1 4b).
 */
export const PartnerCodeChangePage = () => {
  const { t } = useTranslation('partner');
  const { changeId = '' } = useParams();
  const canViewPartners = usePermission(EAuditModule.Fin03, EPermissionAction.View);
  const { data: change, dataUpdatedAt, error, isPending } = usePartnerCodeChangeQuery(changeId);

  if (isPending) return <Skeleton aria-busy="true" className={styles.skeleton} />;
  // BAD_REQUEST: the id in the URL is not a UUID, so no such request can exist.
  if (hasErrorCode(error, EApiErrorCode.NotFound, EApiErrorCode.BadRequest)) {
    return <NotFoundState />;
  }
  // A failed background refetch keeps showing the request already on screen.
  if (!change) throw error;

  return (
    <article className={styles.page}>
      <PageTitle
        title={t('codeChange.pageTitle', { oldCode: change.oldCode, newCode: change.newCode })}
      />
      {canViewPartners ? <PartnerBreadcrumb current={t('codeChange.title')} /> : null}
      <PartnerCodeChangeView
        key={change.id}
        change={change}
        readAt={error ? null : dataUpdatedAt}
      />
    </article>
  );
};
