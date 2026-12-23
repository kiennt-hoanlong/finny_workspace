import { useTranslation } from 'react-i18next';

import { ChevronDownIcon, ChevronUpIcon, GridHeaderCell, SortIcon } from '@mindra-ui';

import { PROJECT_PARAMS } from '../config';
import { useProjectPageParams } from '../hooks';
import styles from './project.module.css';

import type { TProjectSortKey } from '../config';

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

/**
 * A header that sorts the list by its column (2.3 dòng 7): pressed once, up; again, down. The
 * order is kept in the URL and a new order starts at page one.
 */
export const ProjectSortHeader = ({ column }: { column: TProjectSortKey }) => {
  const { t } = useTranslation('project');
  const { params, setParams } = useProjectPageParams();
  const sort = params[PROJECT_PARAMS.sort];
  const direction = params[PROJECT_PARAMS.direction];
  const isSorted = sort === column;
  const handleClick = (): void => {
    const next = isSorted && direction === 'asc' ? 'desc' : 'asc';
    void setParams({
      [PROJECT_PARAMS.sort]: column,
      [PROJECT_PARAMS.direction]: next,
      [PROJECT_PARAMS.page]: null,
    });
  };
  const renderIcon = () => {
    if (!isSorted) return <SortIcon aria-hidden="true" />;
    return direction === 'asc' ? (
      <ChevronUpIcon aria-hidden="true" />
    ) : (
      <ChevronDownIcon aria-hidden="true" />
    );
  };

  return (
    <GridHeaderCell aria-sort={isSorted ? ARIA_SORT[direction] : undefined}>
      <button className={styles.sortButton} onClick={handleClick} type="button">
        {t(`column.${column}`)}
        {renderIcon()}
      </button>
    </GridHeaderCell>
  );
};
