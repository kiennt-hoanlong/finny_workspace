import { useState } from 'react';

import { ENoticeGroup, ENoticeStatus, NOTICE_SHARED_COMPANY } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { FiltersFailure } from '@/features/list-filter';
import { Button } from '@mindra-ui';

import { useNoticeFiltersQuery, useNoticeListParams, useNoticesQuery } from '../hooks';
import {
  hasNoticeFilters,
  NO_NOTICE_FILTERS,
  noticeListSearchParams,
  toNoticeListQuery,
} from '../search-params';
import { NoticeFilterSelect } from './notice-filter-select';
import { NoticeMoreFilters } from './notice-more-filters';
import { NoticeSearchInput } from './notice-search-input';
import styles from './notice.module.css';

/**
 * Search box and filters above the list (FIN-04 UC-02, "Thông tin lưu"). The recipients and the
 * companies are those the server names; "Dùng chung" stands for the notices of no company. Every
 * change goes back to page 1.
 */
export const NoticeToolbar = () => {
  const { t } = useTranslation('notice');
  const [params, setParams] = useNoticeListParams();
  const filters = useNoticeFiltersQuery();
  const list = useNoticesQuery(toNoticeListQuery(params));
  const hasMore = params.reason !== null || params.from !== null || params.to !== null;
  const [isMoreOpen, setIsMoreOpen] = useState(hasMore);
  const companies = filters.data && [
    ...filters.data.companies.map(({ id, name }) => ({ value: id, text: name })),
    { value: NOTICE_SHARED_COMPANY, text: t('filter.sharedCompany') },
  ];

  return (
    <div className={styles.toolbar}>
      <div className={styles.toolbarRow}>
        <NoticeSearchInput className={styles.search} />
        <NoticeFilterSelect
          className={styles.filter}
          isReading={filters.isFetching}
          label={t('filter.recipient')}
          options={filters.data?.recipients.map(({ id, name }) => ({ value: id, text: name }))}
          value={params.recipientId}
          onValueChange={(recipientId) => {
            void setParams({ recipientId, page: null });
          }}
        />
        <NoticeFilterSelect
          className={styles.filter}
          isReading={filters.isFetching}
          label={t('filter.company')}
          options={companies}
          value={params.companyId}
          onValueChange={(companyId) => {
            void setParams({ companyId, page: null });
          }}
        />
        <NoticeFilterSelect
          className={styles.filter}
          label={t('filter.group')}
          value={params.group}
          onValueChange={(value) => {
            const group = noticeListSearchParams.group.parse(value ?? '');
            void setParams({ group, page: null });
          }}
          options={Object.values(ENoticeGroup).map((value) => ({
            value,
            text: t(`group.${value}`),
          }))}
        />
        <NoticeFilterSelect
          className={styles.filter}
          label={t('filter.status')}
          value={params.status}
          onValueChange={(value) => {
            const status = noticeListSearchParams.status.parse(value ?? '');
            void setParams({ status, page: null });
          }}
          options={Object.values(ENoticeStatus).map((value) => ({
            value,
            text: t(`status.${value}`),
          }))}
        />
        <div className={styles.toolbarEnd}>
          <Button
            aria-expanded={isMoreOpen || hasMore}
            onClick={() => setIsMoreOpen((isOpen) => !isOpen)}
            variant="outline"
          >
            {t('filter.more')}
          </Button>
          {hasNoticeFilters(params) ? (
            <Button
              variant="ghost"
              onClick={() => {
                void setParams(NO_NOTICE_FILTERS);
              }}
            >
              {t('filter.clear')}
            </Button>
          ) : null}
        </div>
      </div>
      {isMoreOpen || hasMore ? <NoticeMoreFilters /> : null}
      <FiltersFailure list={list} read={filters} />
    </div>
  );
};
