import { useId } from 'react';

import { EPartnerImportStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, formatVnNumber } from '@mindra-ui';

import { getPartnerImportName } from '../import-format';
import { isPartnerImportRunning } from '../queries';
import { PartnerImportStatusBadge } from './partner-import-badges';
import { PartnerImportProgress } from './partner-import-progress';
import styles from './partner-import-run-summary.module.css';

import type { IPartnerImport } from '@finny/shared';
import type { ReactNode } from 'react';

/** The tiles of design 4.6, in its order. */
const STATS = [
  { key: 'total', field: 'totalRows' },
  { key: 'imported', field: 'importedCount' },
  { key: 'error', field: 'errorCount' },
  { key: 'skipped', field: 'skippedCount' },
  { key: 'pending', field: 'pendingCount' },
] as const satisfies readonly { key: string; field: keyof IPartnerImport }[];

interface IPartnerImportRunSummaryProps {
  run: IPartnerImport;
  /** What the import found, under the tiles: filter, rows, codes given. */
  children?: ReactNode;
}

/**
 * The import picked in the list (design 4.6, step 1): its name and status, then a tile per
 * count, or how far it is while it runs (step 24). A failed one says where it stopped. What a
 * screen reader hears of it is `PartnerImportRunStatus`, which outlasts it.
 */
export const PartnerImportRunSummary = ({ run, children }: IPartnerImportRunSummaryProps) => {
  const { t } = useTranslation('partner');
  const titleId = useId();
  const isRunning = isPartnerImportRunning(run);
  const stoppedRow = run.status === EPartnerImportStatus.Failed ? run.failedAtRowNumber : null;
  const stoppedNote = stoppedRow
    ? t('import.result.stopped', {
        row: formatVnNumber(stoppedRow, 0),
        last: formatVnNumber(run.lastRowNumber, 0),
      })
    : '';
  const note = isRunning ? t('import.result.running') : stoppedNote;

  return (
    <section aria-busy={isRunning} aria-labelledby={titleId} className={styles.summary}>
      <div className={styles.heading}>
        <h2 className={cn(styles.title, 'mindra-text-base-semibold')} id={titleId}>
          {t('import.result.title', { name: getPartnerImportName(run) })}
        </h2>
        <PartnerImportStatusBadge status={run.status} />
      </div>
      {note ? <p className={cn(styles.note, 'mindra-text-sm-regular')}>{note}</p> : null}
      {isRunning ? (
        <PartnerImportProgress run={run} />
      ) : (
        <dl className={styles.stats}>
          {STATS.map(({ key, field }) => (
            <div key={key} className={styles.stat}>
              <dt className={cn(styles.label, 'mindra-text-xs-regular')}>
                {t(`import.result.${key}`)}
              </dt>
              <dd
                className={cn(
                  styles.value,
                  'mindra-text-xl-semibold',
                  key === 'error' && run.errorCount > 0 && styles.danger,
                )}
              >
                {formatVnNumber(run[field], 0)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {children}
    </section>
  );
};
