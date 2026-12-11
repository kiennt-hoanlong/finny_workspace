import { EAuditModule, EPartnerStatus, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';

import { ForbiddenState, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import {
  EditPartnerForm,
  getPartnerPath,
  PartnerBreadcrumb,
  usePartnerWriteRefusalTitle,
} from '@/features/partner';
import { cn } from '@mindra-ui';

import { PartnerLoader } from './partner-loader';
import styles from './partner-page.module.css';

import type { IPartner } from '@finny/shared';

/**
 * "Sửa đối tác": the form of FIN-03 design 4.2 filled with a saved partner. The design draws no
 * edit screen. It opens for a user with Update on FIN-03 at the working company (QT-19 d); anyone
 * else gets the refusal of FIN-01 NFR 11, which the server logs (in the words of UC 4.2 1a for an
 * administrator), and the partner is not even read.
 * An inactive company still opens it, as "Thêm đối tác" does.
 */
export const EditPartnerPage = () => {
  const { t } = useTranslation('partner');
  const refusalTitle = usePartnerWriteRefusalTitle();

  const renderPage = (partner: IPartner) => {
    // A merged partner can no longer change: its own page says where it went.
    if (partner.status === EPartnerStatus.Merged) {
      return <Navigate replace to={getPartnerPath(partner.id)} />;
    }
    return (
      <section className={styles.page}>
        <PartnerBreadcrumb current={t('form.editTitle')} />
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('form.editTitle')}</h1>
        <EditPartnerForm partner={partner} />
      </section>
    );
  };

  return (
    <>
      <PageTitle title={t('form.editTitle')} />
      <PermissionGate
        action={EPermissionAction.Update}
        fallback={<ForbiddenState title={refusalTitle} />}
        module={EAuditModule.Fin03}
      >
        <PartnerLoader>{renderPage}</PartnerLoader>
      </PermissionGate>
    </>
  );
};
