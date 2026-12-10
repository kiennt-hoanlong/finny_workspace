import { useTranslation } from 'react-i18next';

import { PageTitle } from '@/components/common';
import { PartnerBreadcrumb } from '@/features/partner';
import { cn } from '@mindra-ui';

import styles from './partner-page.module.css';

/** FIN-03 design 4.9 Bước 1: the merge suggestions, oldest first (Figma 738:10481). */
export const PartnerMergeSuggestionsPage = () => {
  const { t } = useTranslation('partner');

  return (
    <section className={styles.page}>
      <PageTitle title={t('merge.listTitle')} />
      <PartnerBreadcrumb current={t('merge.listTitle')} />
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('merge.listTitle')}</h1>
      <p className={cn(styles.subtitle, 'mindra-text-sm-regular')}>{t('merge.oldestFirst')}</p>
    </section>
  );
};
