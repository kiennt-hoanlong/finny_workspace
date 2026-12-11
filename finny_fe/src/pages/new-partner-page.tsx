import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ForbiddenState, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import {
  CreatePartnerForm,
  PartnerBreadcrumb,
  usePartnerWriteRefusalTitle,
} from '@/features/partner';
import { cn } from '@mindra-ui';

import styles from './partner-page.module.css';

/**
 * FIN-03 design 4.2 "Thêm đối tác" (Figma 383:23708), for a user with Create on FIN-03 at the
 * working company (QT-19 c); for anyone else the refusal of FIN-01 NFR 11, which the server logs,
 * in the words of UC 4.2 1a for an administrator.
 * An inactive company still opens it: its notice and the refused save say why nothing is saved.
 */
export const NewPartnerPage = () => {
  const { t } = useTranslation('partner');
  const refusalTitle = usePartnerWriteRefusalTitle();

  return (
    <>
      <PageTitle title={t('form.createTitle')} />
      <PermissionGate
        action={EPermissionAction.Create}
        fallback={<ForbiddenState title={refusalTitle} />}
        module={EAuditModule.Fin03}
      >
        <section className={styles.page}>
          <PartnerBreadcrumb current={t('form.createTitle')} />
          <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('form.createTitle')}</h1>
          <CreatePartnerForm />
        </section>
      </PermissionGate>
    </>
  );
};
