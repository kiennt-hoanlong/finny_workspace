import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { usePermission } from '@/features/access';
import { ReadFailure } from '@/features/approval';
import { BookPager } from '@/features/journal';
import { useReadFailureText } from '@/features/list-filter';
import { useKeptRead } from '@/lib';
import { Card, cn, formatVnNumber } from '@mindra-ui';

import { useMisaExportListQuery } from '../hooks';
import { useMisaPeriods } from '../use-misa-periods';
import bookStyles from './book-card.module.css';
import { MisaExportHistoryTable } from './misa-export-history-table';
import styles from './misa-export-history.module.css';

const MisaExportHistoryCard = () => {
  const { t } = useTranslation('journalBook');
  const [page, setPage] = useState(1);
  const query = useMisaExportListQuery({ page });
  const { data, failure } = useKeptRead(query);
  const describeFailure = useReadFailureText();
  const misa = useMisaPeriods();

  // The periods name each export. Without them the journal above tells what could not be read.
  if (!misa) return null;
  // Nothing exported yet, or not known yet: the design has no card then.
  if (!failure && !data?.meta.total) return null;
  return (
    <Card aria-busy={query.isFetching} className={bookStyles.card}>
      <div className={bookStyles.header}>
        <h2 className={cn(bookStyles.title, 'mindra-text-base-semibold')}>
          {t('misaExports.title')}
        </h2>
        {data ? (
          <p className={cn(bookStyles.summary, 'mindra-text-xs-regular')}>
            {t('misaExports.total', { total: formatVnNumber(data.meta.total, 0) })}
          </p>
        ) : null}
      </div>
      {failure ? (
        <div className={styles.failure}>
          <ReadFailure
            describeError={describeFailure}
            error={failure.error}
            onRetry={failure.onRetry}
          />
        </div>
      ) : null}
      {data ? (
        <MisaExportHistoryTable
          canDownload={misa.canDownload}
          exports={data.items}
          periods={misa.periods}
        />
      ) : null}
      {data && data.meta.totalPages > 1 ? (
        <BookPager meta={data.meta} onPageChange={setPage} unit="runs" />
      ) : null}
    </Card>
  );
};

/**
 * "Các lần đã xuất sang MISA" under the journal (FIN-02 QT-89; Figma 1665:224098), for whoever has
 * "Xem" of FIN-02: read only, and the file of an export only for those who may export.
 */
export const MisaExportHistory = () =>
  usePermission(EAuditModule.Fin02, EPermissionAction.View) ? <MisaExportHistoryCard /> : null;
