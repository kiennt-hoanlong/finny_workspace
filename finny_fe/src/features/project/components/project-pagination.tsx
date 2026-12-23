import { useTranslation } from 'react-i18next';

import { formatVnNumber, getPageRange, Pagination } from '@mindra-ui';

import { PROJECT_PAGE_SIZE } from '../config';
import styles from './project.module.css';

const PAGE_SIZES = [PROJECT_PAGE_SIZE];

/** FIN-02 mục 2.3 dòng 7 fixes 50 rows a page: the size select offers nothing else. */
const keepPageSize = (): void => {};

interface IProjectPaginationProps {
  page: number;
  total: number;
  onPageChange: (page: number) => void;
}

/** The footer of the list, once there is more than one page. */
export const ProjectPagination = ({ page, total, onPageChange }: IProjectPaginationProps) => {
  const { t } = useTranslation('project');
  const pageCount = Math.max(1, Math.ceil(total / PROJECT_PAGE_SIZE));
  const { from, to } = getPageRange(page, PROJECT_PAGE_SIZE, total);

  if (pageCount <= 1) return null;
  return (
    <Pagination
      className={styles.pagination}
      onPageChange={onPageChange}
      onPageSizeChange={keepPageSize}
      page={page}
      pageCount={pageCount}
      pageSize={PROJECT_PAGE_SIZE}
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
