import { Suspense } from 'react';

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ListSkeleton, PageTitle } from '@/components/common';
import { ProductList, ProductSearch, ViewModeToggle } from '@/features/product';
import { buttonVariants } from '@mindra-ui';

import styles from './pages.module.css';

export const ProductsPage = () => {
  const { t } = useTranslation('product');

  return (
    <section className={styles.section}>
      <PageTitle title={t('list.title')} />
      <div className={styles.titleRow}>
        <h1 className={styles.heading}>{t('list.title')}</h1>
        <Link className={buttonVariants()} to="/products/new">
          {t('list.create')}
        </Link>
      </div>
      <div className={styles.toolbar}>
        <ProductSearch />
        <ViewModeToggle />
      </div>
      <Suspense fallback={<ListSkeleton />}>
        <ProductList />
      </Suspense>
    </section>
  );
};
