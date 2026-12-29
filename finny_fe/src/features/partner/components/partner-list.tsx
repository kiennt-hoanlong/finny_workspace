import { useTranslation } from 'react-i18next';

import { useKeptRead } from '@/lib';
import { Card, cn, formatVnNumber } from '@mindra-ui';

import { usePartnerListParams, usePartnersQuery } from '../hooks';
import { isPartnerListFiltered, toPartnerListQuery } from '../search-params';
import { PartnerCardList } from './partner-card-list';
import { PartnerListEmpty } from './partner-list-empty';
import { PartnerListFooter } from './partner-list-footer';
import { PartnerListNotFound } from './partner-list-not-found';
import styles from './partner-list.module.css';
import { PartnerTable } from './partner-table';

import type { IPartnerListSlots } from '../types';

/**
 * Result card of design 4.1 (Figma 191:853) and the line under it. `loading` stands in while the
 * first page loads, `renderError` in place of the card. A page read already stays while reading it
 * again fails, which is told above the page.
 */
export const PartnerList = ({ loading, renderError }: IPartnerListSlots) => {
  const { t } = useTranslation('partner');
  const [params, setParams] = usePartnerListParams();
  const { data, failure, isReading } = useKeptRead(usePartnersQuery(toPartnerListQuery(params)));

  const handleClearFilters = (): void => {
    void setParams(null);
  };
  const handleChangePage = (page: number): void => {
    void setParams({ page });
  };

  if (failure) return renderError({ onRetry: failure.onRetry, requestId: failure.requestId });
  if (!data) return loading;

  const { items, meta } = data;
  const q = params.q.trim();
  const total = formatVnNumber(meta.total, 0);
  const countText = q
    ? t('list.matchCount', { count: meta.total, total, q })
    : t('list.count', { count: meta.total, total });
  const hasRows = items.length > 0;
  // A page past the last one also comes back empty: the way out is the same.
  const isNarrowed = isPartnerListFiltered(params) || meta.total > 0;
  const emptyText = isNarrowed ? t('list.noMatch') : t('list.empty');
  // 3a: no partner matches the search. Past the last page of a search, partners do match.
  const isNotFound = q !== '' && meta.total === 0;
  const renderEmpty = () =>
    isNotFound ? (
      <PartnerListNotFound onClearFilters={handleClearFilters} />
    ) : (
      <PartnerListEmpty
        message={emptyText}
        onClearFilters={isNarrowed ? handleClearFilters : undefined}
      />
    );

  return (
    <>
      <Card aria-busy={isReading} className={styles.card}>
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
          renderEmpty()
        )}
      </Card>
      {hasRows ? <PartnerListFooter meta={meta} onPageChange={handleChangePage} /> : null}
    </>
  );
};
