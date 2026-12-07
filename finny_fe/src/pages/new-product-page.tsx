import { useTranslation } from 'react-i18next';

import { PageTitle } from '@/components/common';
import { CreateProductForm } from '@/features/product';

import styles from './pages.module.css';

export const NewProductPage = () => {
  const { t } = useTranslation('product');

  return (
    <section className={styles.section}>
      <PageTitle title={t('form.title')} />
      <h1 className={styles.heading}>{t('form.title')}</h1>
      <CreateProductForm />
    </section>
  );
};
