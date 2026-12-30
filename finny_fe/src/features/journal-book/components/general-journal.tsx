import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { BookPager } from '@/features/journal';
import { isApiError } from '@/lib';
import { Callout, Card, cn, formatVnNumber } from '@mindra-ui';

import { formatDayRange } from '../format';
import { useGeneralJournalQuery } from '../hooks';
import {
  isGeneralJournalFiltered,
  NO_GENERAL_JOURNAL_FILTERS,
  toGeneralJournalPath,
  toGeneralJournalQuery,
} from '../search-params';
import { useGeneralJournalParams } from '../use-general-journal-params';
import styles from './book-card.module.css';
import { GeneralJournalEmpty } from './general-journal-empty';
import { GeneralJournalTable } from './general-journal-table';

import type { ReactNode } from 'react';

const FORBIDDEN = 403;

interface IGeneralJournalProps {
  /** Stands in while the first page loads. */
  loading: ReactNode;
  /** Shown in the card's place when the backend refuses the journal. */
  forbidden: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

/**
 * The card of "Sổ Nhật ký chung" (UC 4.7 bước 2 and 8; Figma 738:45410): the lines of the posted
 * entries of the period and the version the address names, and above it how many entries wait to be
 * exported to MISA again (11b). The page on screen stays while a filter or the page changes.
 */
export const GeneralJournal = ({ loading, forbidden, renderError }: IGeneralJournalProps) => {
  const { t } = useTranslation('journalBook');
  const [params, setParams] = useGeneralJournalParams();
  const query = useGeneralJournalQuery(toGeneralJournalQuery(params));
  const company = useSessionQuery().data?.activeCompany?.name ?? '';

  const handleClearFilters = (): void => {
    void setParams(NO_GENERAL_JOURNAL_FILTERS);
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
  const summary = t('journal.summary', {
    range: formatDayRange(meta.range.from, meta.range.to),
    total: formatVnNumber(meta.total, 0),
  });

  return (
    <>
      {meta.needsMisaReexportCount > 0 ? (
        <Callout
          tone="warning"
          title={t('journal.needsReexport', {
            total: formatVnNumber(meta.needsMisaReexportCount, 0),
          })}
        />
      ) : null}
      <Card aria-busy={query.isFetching} className={styles.card}>
        <div className={styles.header}>
          <h2 className={cn(styles.title, 'mindra-text-base-semibold')}>
            {t('journal.cardTitle', { company })}
          </h2>
          <p className={cn(styles.summary, 'mindra-text-xs-regular')}>{summary}</p>
        </div>
        {meta.includesHiddenPay ? (
          <p className={cn(styles.notice, 'mindra-text-xs-semibold')}>{t('includesHiddenPay')}</p>
        ) : null}
        {items.length > 0 ? (
          <>
            <GeneralJournalTable
              lines={items}
              listPath={toGeneralJournalPath(params)}
              meta={meta}
            />
            <BookPager meta={meta} onPageChange={handlePageChange} />
          </>
        ) : (
          <GeneralJournalEmpty
            // A page past the last one also comes back empty: the way out is the same.
            isNarrowed={isGeneralJournalFiltered(params) || meta.total > 0}
            meta={meta}
            onClearFilters={handleClearFilters}
          />
        )}
      </Card>
    </>
  );
};
