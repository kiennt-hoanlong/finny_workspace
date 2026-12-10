import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ForbiddenState, PageTitle } from '@/components/common';
import { usePermission } from '@/features/access';
import { CreatePartnerForm, PartnerBreadcrumb } from '@/features/partner';
import { cn } from '@mindra-ui';

import styles from './partner-page.module.css';

/**
 * FIN-03 design 4.2 "Thêm đối tác" (Figma 383:23708), for a user with Create on FIN-03 at the
 * working company (QT-19 c). An inactive company still opens it: its notice and the refused save
 * say why nothing is saved.
 */
export const NewPartnerPage = () => {
  const { t } = useTranslation('partner');
  const canCreate = usePermission(EAuditModule.Fin03, EPermissionAction.Create);

  if (!canCreate) return <ForbiddenState />;

  return (
    <section className={styles.page}>
      <PageTitle title={t('form.createTitle')} />
      <PartnerBreadcrumb current={t('form.createTitle')} />
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('form.createTitle')}</h1>
      <CreatePartnerForm />
    </section>
  );
};
