import { EAuditModule, EPartnerStatus, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import {
  EditPartnerForm,
  PartnerBreadcrumb,
  usePartnerWriteRefusalTitle,
} from '@/features/partner';
import { useHasUnsavedChanges } from '@/lib';
import { cn } from '@mindra-ui';

import { PartnerDetailPage } from './partner-detail-page';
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
  const isTyped = useHasUnsavedChanges();

  const renderPage = (partner: IPartner) => {
    // UC 4.2 S2a: no form for a merged partner, whose page says why and where to do it instead.
    // Merged while someone types, the form keeps what they typed: "Lưu" then says the same.
    if (partner.status === EPartnerStatus.Merged && !isTyped) {
      return <PartnerDetailPage asked="save" />;
    }
    return (
      <section className={styles.page}>
        <PageTitle title={t('form.editTitle')} />
        <PartnerBreadcrumb current={t('form.editTitle')} />
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('form.editTitle')}</h1>
        <EditPartnerForm key={partner.id} partner={partner} />
      </section>
    );
  };

  return (
    <PermissionGate
      action={EPermissionAction.Update}
      module={EAuditModule.Fin03}
      refusalTitle={refusalTitle}
    >
      <PartnerLoader>{renderPage}</PartnerLoader>
    </PermissionGate>
  );
};
