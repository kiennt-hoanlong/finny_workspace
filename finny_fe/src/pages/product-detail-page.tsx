import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { NotFoundState, PageTitle } from '@/components/common';
import { ProductStatusBadge, useProductQuery } from '@/features/product';
import { isApiError } from '@/lib';
import { buttonVariants, Skeleton } from '@mindra-ui';

import styles from './pages.module.css';

export const ProductDetailPage = () => {
  const { t } = useTranslation('product');
  const { id = '' } = useParams();
  const { data: product, error, isPending } = useProductQuery(id);

  if (isPending) return <Skeleton aria-busy="true" className={styles.detailSkeleton} />;
  // 400: the id in the URL is not a UUID, so no such product can exist.
  if (isApiError(error, 404) || isApiError(error, 400)) return <NotFoundState />;
  // A failed background refetch keeps showing the product already on screen.
  if (!product) throw error;

  return (
    <article className={styles.section}>
      <PageTitle title={product.name} />
      <h1 className={styles.heading}>{product.name}</h1>
      <p>
        {t('detail.price')}: ${product.price}
      </p>
      <p className={styles.inline}>
        {t('detail.status')}: <ProductStatusBadge status={product.status} />
      </p>
      <Link
        className={buttonVariants({ variant: 'outline', className: styles.fit })}
        to="/products"
      >
        {t('detail.back')}
      </Link>
    </article>
  );
};
