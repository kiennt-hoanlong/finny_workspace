import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { useParams } from 'react-router';

import { ForbiddenState, NotFoundState, PageTitle } from '@/components/common';
import { AdminTabs, usePermission } from '@/features/access';
import { CompanyBreadcrumb, CompanyDetail, useCompanyQuery } from '@/features/company';
import { hasErrorCode } from '@/lib';
import { Skeleton } from '@mindra-ui';

import styles from './admin-page.module.css';

/** The company named by the `:id` of the route, once it is here. */
const CompanyDetailContent = ({ id }: { id: string }) => {
  const { data: company, error, isPending } = useCompanyQuery(id);

  if (isPending) return <Skeleton aria-busy="true" className={styles.skeleton} />;
  // BAD_REQUEST: the id in the URL is not a UUID, so no such company can exist.
  if (hasErrorCode(error, EApiErrorCode.NotFound, EApiErrorCode.BadRequest)) {
    return <NotFoundState />;
  }
  if (hasErrorCode(error, EApiErrorCode.PermissionDenied, EApiErrorCode.Forbidden)) {
    return <ForbiddenState />;
  }
  // A failed background refetch keeps showing the company already on screen.
  if (!company) throw error;

  return (
    <>
      <PageTitle title={company.name} />
      {/* Another company is another page: its dialogs start over. */}
      <CompanyDetail key={company.id} company={company} />
    </>
  );
};

/** FIN-01 UC 4.6, the company page (Figma 739:96211), for a user with View on FIN-01. */
export const CompanyDetailPage = () => {
  const { id = '' } = useParams();
  const canView = usePermission(EAuditModule.Fin01, EPermissionAction.View);

  if (!canView) return <ForbiddenState />;

  return (
    <article className={styles.page}>
      <CompanyBreadcrumb />
      <AdminTabs />
      <CompanyDetailContent id={id} />
    </article>
  );
};
