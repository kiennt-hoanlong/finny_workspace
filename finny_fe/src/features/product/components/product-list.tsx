import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button, Card, CardAction, CardDescription, CardHeader, CardTitle } from '@mindra-ui';

import { useProductFilter, useProductsQuery } from '../hooks';
import { useProductUiStore } from '../store';
import styles from './product-list.module.css';
import { ProductPrice } from './product-price';
import { ProductStatusBadge } from './product-status-badge';

export const ProductList = () => {
  const { t } = useTranslation(['product']);
  const { data, isFetching } = useProductsQuery();
  const [{ page }, setFilter] = useProductFilter();
  const viewMode = useProductUiStore((state) => state.viewMode);

  const totalPages = Math.max(1, data.meta.totalPages);
  const hasPrevious = page > 1;
  const hasNext = page < totalPages;

  const handleChangePage = (nextPage: number): void => {
    void setFilter({ page: nextPage });
  };

  if (data.items.length === 0) return <p className={styles.empty}>{t('list.empty')}</p>;

  return (
    <div aria-busy={isFetching} className={styles.wrapper}>
      <ul className={viewMode === 'grid' ? styles.grid : styles.list}>
        {data.items.map((product) => (
          <li key={product.id}>
            <Card>
              <CardHeader>
                <CardTitle>
                  <Link className={styles.link} to={`/products/${product.id}`}>
                    {product.name}
                  </Link>
                </CardTitle>
                <CardDescription>
                  <ProductPrice value={product.price} />
                </CardDescription>
                <CardAction>
                  <ProductStatusBadge status={product.status} />
                </CardAction>
              </CardHeader>
            </Card>
          </li>
        ))}
      </ul>
      <nav className={styles.pagination}>
        <Button
          disabled={!hasPrevious}
          onClick={() => handleChangePage(page - 1)}
          size="sm"
          variant="outline"
        >
          {t('list.previous')}
        </Button>
        <span>{t('list.page', { page, total: totalPages })}</span>
        <Button
          disabled={!hasNext}
          onClick={() => handleChangePage(page + 1)}
          size="sm"
          variant="outline"
        >
          {t('list.next')}
        </Button>
      </nav>
    </div>
  );
};
