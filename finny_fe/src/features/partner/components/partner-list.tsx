import { EPartnerStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { isApiError } from '@/lib';
import { Card, cn, formatVnNumber } from '@mindra-ui';

import { isPartnerListFiltered, toPartnerListQuery } from '../search-params';
import { isPastLastPage, usePageWithinRange } from '../use-page-within-range';
import { usePartnerListParams, usePartnersQuery } from '../use-partner-list';
import { PartnerCardList } from './partner-card-list';
import { PartnerListEmpty } from './partner-list-empty';
import { PartnerListFooter } from './partner-list-footer';
import { PartnerListNotFound } from './partner-list-not-found';
import styles from './partner-list.module.css';
import { PartnerTable } from './partner-table';

import type { IPartnerListSlots } from '../types';

/**
 * Result card of design 4.1 (Figma 191:853) and the line under it. `loading` stands in while the
 * first page loads, or the last page in place of one past it; `renderError` in place of the card.
 */
export const PartnerList = ({ loading, renderError }: IPartnerListSlots) => {
  const { t } = useTranslation('partner');
  const [params, setParams] = usePartnerListParams();
  const query = usePartnersQuery(toPartnerListQuery(params));

  const handleRetry = (): void => {
    void query.refetch();
  };
  const handleChangePage = (page: number): void => {
    void setParams({ page });
  };
  usePageWithinRange(query, handleChangePage);

  if (query.isPending || isPastLastPage(query.data?.meta)) return loading;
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
  const isMergedList = params.status === EPartnerStatus.Merged;
  // Until the answer to a cleared filter comes, what is on screen is still what the filter found.
  const empty =
    isPartnerListFiltered(params) || query.isPlaceholderData ? (
      <PartnerListNotFound />
    ) : (
      <PartnerListEmpty message={t('list.empty')} />
    );

  return (
    <>
      <Card aria-busy={query.isFetching} className={styles.card}>
        <div className={styles.header}>
          <h2 className={cn(styles.count, 'mindra-text-base-semibold')}>{countText}</h2>
          <p className={cn(styles.hint, 'mindra-text-xs-regular')}>
            {isMergedList ? t('list.mergedHint') : t('list.searchHint')}
          </p>
        </div>
        {hasRows ? (
          <>
            <PartnerTable className={styles.table} isMergedList={isMergedList} partners={items} />
            <PartnerCardList
              className={styles.cards}
              isMergedList={isMergedList}
              partners={items}
            />
          </>
        ) : (
          empty
        )}
      </Card>
      {hasRows ? <PartnerListFooter meta={meta} onPageChange={handleChangePage} /> : null}
    </>
  );
};
