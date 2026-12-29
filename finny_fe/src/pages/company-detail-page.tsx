import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { useParams } from 'react-router';

import { ForbiddenState, NotFoundState, PageTitle } from '@/components/common';
import { AdminTabs, PermissionGate } from '@/features/access';
import { CompanyDetail, useCompanyQuery } from '@/features/company';
import { hasErrorCode, useKeptRead } from '@/lib';
import { Skeleton } from '@mindra-ui';

import styles from './admin-page.module.css';

/** The company named by the `:id` of the route, once it is here. */
const CompanyDetailContent = ({ id }: { id: string }) => {
  // A company on screen stays, with a word above it, while reading it again fails.
  const { data: company, failure } = useKeptRead(useCompanyQuery(id));

  if (failure) {
    const { error } = failure;
    // BAD_REQUEST: the id in the URL is not a UUID, so no such company can exist.
    if (hasErrorCode(error, EApiErrorCode.NotFound, EApiErrorCode.BadRequest)) {
      return <NotFoundState />;
    }
    if (hasErrorCode(error, EApiErrorCode.PermissionDenied, EApiErrorCode.Forbidden)) {
      return <ForbiddenState />;
    }
    throw error;
  }
  if (!company) return <Skeleton aria-busy="true" className={styles.skeleton} />;

  return (
    <>
      <PageTitle title={company.name} />
      {/* Another company is another page: its dialogs start over. */}
      <CompanyDetail key={company.id} company={company} />
    </>
  );
};

/** FIN-01 UC 4.6, the company page (Figma 822:12494), for a user with View on FIN-01. */
export const CompanyDetailPage = () => {
  const { id = '' } = useParams();

  return (
    <PermissionGate action={EPermissionAction.View} module={EAuditModule.Fin01}>
      <article className={styles.page}>
        <AdminTabs />
        <CompanyDetailContent id={id} />
      </article>
    </PermissionGate>
  );
};
