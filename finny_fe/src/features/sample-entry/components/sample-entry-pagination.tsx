import { useTranslation } from 'react-i18next';

import { formatVnNumber, getPageRange, Pagination } from '@mindra-ui';

import { SAMPLE_ENTRY_PAGE_SIZE } from '../config';
import styles from './sample-entry.module.css';

const PAGE_SIZES = [SAMPLE_ENTRY_PAGE_SIZE];

/** FIN-02 mục 2.3 dòng 7 fixes 50 rows a page: the size select offers nothing else. */
const keepPageSize = (): void => {};

interface ISampleEntryPaginationProps {
  page: number;
  total: number;
  onPageChange: (page: number) => void;
}

/** The footer of the list (Figma "Pagination"), once there is more than one page. */
export const SampleEntryPagination = ({
  page,
  total,
  onPageChange,
}: ISampleEntryPaginationProps) => {
  const { t } = useTranslation('sampleEntry');
  const pageCount = Math.max(1, Math.ceil(total / SAMPLE_ENTRY_PAGE_SIZE));
  const { from, to } = getPageRange(page, SAMPLE_ENTRY_PAGE_SIZE, total);

  if (pageCount <= 1) return null;
  return (
    <Pagination
      className={styles.pagination}
      onPageChange={onPageChange}
      onPageSizeChange={keepPageSize}
      page={page}
      pageCount={pageCount}
      pageSize={SAMPLE_ENTRY_PAGE_SIZE}
      pageSizeOptions={PAGE_SIZES}
      rangeText={`${formatVnNumber(from, 0)} – ${formatVnNumber(to, 0)}`}
      totalText={t('pagination.total', { total: formatVnNumber(total, 0) })}
      labels={{
        first: t('pagination.first'),
        previous: t('pagination.previous'),
        next: t('pagination.next'),
        last: t('pagination.last'),
        pageSize: t('pagination.pageSize'),
      }}
    />
  );
};
