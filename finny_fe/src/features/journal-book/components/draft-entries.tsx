import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { BookPager } from '@/features/journal';
import { isApiError } from '@/lib';
import { Card, cn, formatVnNumber } from '@mindra-ui';

import { useJournalEntryListQuery } from '../hooks';
import {
  isDraftEntriesFiltered,
  toDraftEntriesPath,
  toJournalEntryListQuery,
} from '../search-params';
import { useDraftEntriesParams } from '../use-draft-entries-params';
import { useFiscalYears } from '../use-fiscal-years';
import styles from './book-card.module.css';
import { DraftEntriesEmpty } from './draft-entries-empty';
import { DraftEntriesTable } from './draft-entries-table';

import type { ReactNode } from 'react';

const FORBIDDEN = 403;

interface IDraftEntriesProps {
  /** Stands in while the first page loads. */
  loading: ReactNode;
  /** Shown in the card's place when the backend refuses the list. */
  forbidden: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

/**
 * The card of the tab "Bút toán nháp và đã hủy" (UC 4.7; Figma 1475:254875): the drafts and the
 * cancelled entries of one fiscal year, which the books do not show.
 */
export const DraftEntries = ({ loading, forbidden, renderError }: IDraftEntriesProps) => {
  const { t } = useTranslation('journalBook');
  const [params, setParams] = useDraftEntriesParams();
  const { currentYear } = useFiscalYears();
  const year = params.year ?? currentYear;
  const query = useJournalEntryListQuery(toJournalEntryListQuery(params, year));
  const company = useSessionQuery().data?.activeCompany?.name ?? '';

  const handleClearFilters = (): void => {
    void setParams({ q: null, period: null, status: null, page: null });
  };
  const handlePageChange = (page: number): void => {
    void setParams({ page });
  };

  if (query.isPending) return loading;
  if (query.isError) {
    if (isApiError(query.error) && query.error.status === FORBIDDEN) return forbidden;
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    const handleRetry = (): void => {
      void query.refetch();
    };
    return renderError({ onRetry: handleRetry, requestId });
  }

  const { items, meta } = query.data;

  return (
    <Card aria-busy={query.isFetching} className={styles.card}>
      <div className={styles.header}>
        <h2 className={cn(styles.title, 'mindra-text-base-semibold')}>
          {t('drafts.cardTitle', { company })}
        </h2>
        <p className={cn(styles.summary, 'mindra-text-xs-regular')}>
          {t('drafts.summary', { year, total: formatVnNumber(meta.total, 0) })}
        </p>
      </div>
      {items.length > 0 ? (
        <>
          <DraftEntriesTable entries={items} listPath={toDraftEntriesPath(params)} />
          <BookPager meta={meta} onPageChange={handlePageChange} />
        </>
      ) : (
        <DraftEntriesEmpty
          // A page past the last one also comes back empty: the way out is the same.
          isNarrowed={isDraftEntriesFiltered(params) || meta.total > 0}
          onClearFilters={handleClearFilters}
          year={year}
        />
      )}
    </Card>
  );
};
