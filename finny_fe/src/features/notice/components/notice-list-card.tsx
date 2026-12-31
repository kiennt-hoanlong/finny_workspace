import { useState } from 'react';

import { ENoticeSort, ESortOrder, NOTICE_LIST_PAGE_SIZES } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Card,
  cn,
  formatVnNumber,
  getPageRange,
  Pagination,
  useRowSelection,
} from '@mindra-ui';

import { countResendDoubts } from '../format';
import { useNoticeFiltersQuery, useNoticeListParams } from '../hooks';
import { hasNoticeFilters } from '../search-params';
import { useResendBatch } from '../use-resend-batch';
import { NoticeTable } from './notice-table';
import styles from './notice.module.css';
import { ResendQuestionDialog } from './resend-question-dialog';

import type { INoticeListItem } from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

const PAGE_SIZES = [...NOTICE_LIST_PAGE_SIZES];

interface INoticeListCardProps {
  page: IPaginatedResponse<INoticeListItem>;
  isFetching: boolean;
  onResend: (notice: INoticeListItem) => void;
}

/**
 * "Danh sách thông báo": the rows of a page, the marks for "Gửi lại các dòng đã chọn" (UC-02 A2)
 * and the pages. Only failed rows the viewer may send again, and that nobody is sending, can be
 * marked: at most the fifty of the page. Someone who may send nothing again, at any company, has
 * neither the button nor the marks.
 */
export const NoticeListCard = ({
  page: { items, meta },
  isFetching,
  onResend,
}: INoticeListCardProps) => {
  const { t } = useTranslation('notice');
  const [params, setParams] = useNoticeListParams();
  const { data: filters } = useNoticeFiltersQuery();
  const canResend = filters?.canResend ?? items.some((notice) => notice.canResend);
  const selectable = items.filter((notice) => notice.canResend && !notice.isBeingSent);
  const selection = useRowSelection(selectable.map(({ id }) => id));
  const [isAsking, setIsAsking] = useState(false);
  const batch = useResendBatch(selection.clear);
  const marked = selectable.filter(({ id }) => selection.isSelected(id));
  const doubts = countResendDoubts(marked);
  const { from, to } = getPageRange(meta.page, meta.limit, meta.total);
  const isNewestFirst =
    params.sort === null ||
    (params.sort === ENoticeSort.CreatedAt && params.order === ESortOrder.Desc);

  return (
    <Card aria-busy={isFetching} className={styles.listCard}>
      <header className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>{t('list.title')}</h2>
        {canResend ? (
          <Button
            className={styles.cardAction}
            disabled={marked.length === 0 || batch.isStarting}
            onClick={() => setIsAsking(true)}
            variant={marked.length === 0 ? 'outline' : 'default'}
          >
            {t('list.resendSelected')}
          </Button>
        ) : null}
        {isNewestFirst ? (
          <span className={cn(styles.cardNote, 'mindra-text-xs-regular')}>
            {t('list.newestFirst')}
          </span>
        ) : null}
      </header>
      {items.length > 0 ? (
        <NoticeTable
          canResend={canResend}
          hasSelectable={selectable.length > 0}
          notices={items}
          onResend={onResend}
          openId={params.notice}
          selection={selection}
          onOpen={(notice) => {
            void setParams({ notice });
          }}
        />
      ) : (
        <p className={cn(styles.empty, 'mindra-text-sm-regular')}>
          {t(hasNoticeFilters(params) ? 'list.noMatch' : 'list.noData')}
        </p>
      )}
      <Pagination
        className={styles.pagination}
        page={meta.page}
        pageCount={Math.max(1, meta.totalPages)}
        pageSize={params.limit}
        pageSizeOptions={PAGE_SIZES}
        rangeText={`${formatVnNumber(from, 0)} – ${formatVnNumber(to, 0)}`}
        totalText={t('list.total', { total: formatVnNumber(meta.total, 0) })}
        labels={{
          first: t('list.pagination.first'),
          previous: t('list.pagination.previous'),
          next: t('list.pagination.next'),
          last: t('list.pagination.last'),
          pageSize: t('list.pagination.pageSize'),
        }}
        onPageChange={(next) => {
          void setParams({ page: next });
        }}
        onPageSizeChange={(size) => {
          const limit = NOTICE_LIST_PAGE_SIZES.find((offered) => offered === size);
          void setParams({ limit, page: null });
        }}
      />
      <ResendQuestionDialog
        isOpen={isAsking}
        isPending={false}
        onCancel={() => setIsAsking(false)}
        question={t('resend.askMany', { count: marked.length })}
        doubts={[
          ...(doubts.lostRole > 0 ? [t('resend.lostRoleMany', { count: doubts.lostRole })] : []),
          ...(doubts.maybeReceived > 0
            ? [t('resend.maybeReceivedMany', { count: doubts.maybeReceived })]
            : []),
        ]}
        onConfirm={() => {
          setIsAsking(false);
          batch.start(marked.map(({ id }) => id));
        }}
      />
    </Card>
  );
};
