import { useTranslation } from 'react-i18next';

import { ChevronDownIcon, ChevronUpIcon, GridHeaderCell, SortIcon } from '@mindra-ui';

import { useSampleEntryPageParams } from '../hooks';
import styles from './sample-entry.module.css';

import type { TSampleEntrySortKey } from '../search-params';

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

/**
 * A header that sorts the list by its column (FIN-02 mục 2.3 dòng 7): pressed once, up; again,
 * down. The order is kept in the URL and a new order starts at page one.
 */
export const SampleEntrySortHeader = ({ column }: { column: TSampleEntrySortKey }) => {
  const { t } = useTranslation('sampleEntry');
  const [{ sort, direction }, setParams] = useSampleEntryPageParams();
  const isSorted = sort === column;
  const handleClick = (): void => {
    const next = isSorted && direction === 'asc' ? 'desc' : 'asc';
    void setParams({ sort: column, direction: next, page: null });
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
