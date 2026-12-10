import { useTranslation } from 'react-i18next';

import { PageTitle } from '@/components/common';
import { CreatePartnerForm, PartnerBreadcrumb } from '@/features/partner';
import { cn } from '@mindra-ui';

import styles from './partner-page.module.css';

/** FIN-03 design 4.2 "Thêm đối tác" (Figma 383:23708). */
export const NewPartnerPage = () => {
  const { t } = useTranslation('partner');

  return (
    <section className={styles.page}>
      <PageTitle title={t('form.createTitle')} />
      <PartnerBreadcrumb current={t('form.createTitle')} />
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('form.createTitle')}</h1>
      <CreatePartnerForm />
    </section>
  );
};
