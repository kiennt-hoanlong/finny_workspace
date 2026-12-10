import { useTranslation } from 'react-i18next';

import { isApiError } from '@/lib';
import { Card, cn, formatVnNumber } from '@mindra-ui';

import { usePartnerListParams, usePartnersQuery } from '../hooks';
import { isPartnerListFiltered, toPartnerListQuery } from '../search-params';
import { PartnerCardList } from './partner-card-list';
import { PartnerListEmpty } from './partner-list-empty';
import { PartnerListFooter } from './partner-list-footer';
import styles from './partner-list.module.css';
import { PartnerTable } from './partner-table';

import type { ReactNode } from 'react';

interface IPartnerListErrorProps {
  onRetry: () => void;
  /** Lets the user quote the failed request in a report. */
  requestId?: string;
}

/** A feature may not import the app's common components, so the page hands them in. */
interface IPartnerListProps {
  /** Shown while the first page loads. */
  loading: ReactNode;
  /** Shown in place of the card when the list cannot be loaded. */
  renderError: (props: IPartnerListErrorProps) => ReactNode;
}

/** Result card of design 4.1 (Figma 191:853) and the line under it. */
export const PartnerList = ({ loading, renderError }: IPartnerListProps) => {
  const { t } = useTranslation('partner');
  const [params, setParams] = usePartnerListParams();
  const query = usePartnersQuery(toPartnerListQuery(params));

  const handleRetry = (): void => {
    void query.refetch();
  };
  const handleClearFilters = (): void => {
    void setParams(null);
  };
  const handleChangePage = (page: number): void => {
    void setParams({ page });
  };

  if (query.isPending) return loading;
  if (query.isError) {
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    return renderError({ onRetry: handleRetry, requestId });
  }

  const { items, meta } = query.data;
  const q = params.q.trim();
  const total = formatVnNumber(meta.total, 0);
  const countText = q
    ? t('list.matchCount', { count: meta.total, total, q })
    : t('list.count', { count: meta.total, total });
  const hasRows = items.length > 0;
  // A page past the last one also comes back empty: the way out is the same.
  const isNarrowed = isPartnerListFiltered(params) || meta.total > 0;
  const emptyText = isNarrowed ? t('list.noMatch') : t('list.empty');

  return (
    <>
      <Card aria-busy={query.isFetching} className={styles.card}>
        <div className={styles.header}>
          <h2 className={cn(styles.count, 'mindra-text-base-semibold')}>{countText}</h2>
          <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('list.searchHint')}</p>
        </div>
        {hasRows ? (
          <>
            <PartnerTable className={styles.table} partners={items} />
            <PartnerCardList className={styles.cards} partners={items} />
          </>
        ) : (
          <PartnerListEmpty
            message={emptyText}
            onClearFilters={isNarrowed ? handleClearFilters : undefined}
          />
        )}
      </Card>
      {hasRows ? <PartnerListFooter meta={meta} onPageChange={handleChangePage} /> : null}
    </>
  );
};
