import { EReconciliationRunKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatMonth } from '@/features/journal';
import { Callout } from '@mindra-ui';

import { formatRunDay } from '../format';
import { useNewestOpenRun } from '../hooks';

import type { IReconciliationRunDetail } from '@finny/shared';

interface IOpenRunNoticeProps {
  /** The run on screen: a recalculation that still finds lines says so itself (12a). */
  shownRun?: IReconciliationRunDetail;
}

/**
 * Bước 6 (Figma 1665:232935): one yellow line above the runs while a line waits to be handled, about
 * the newest run that has one, whichever run is on screen. A line of a period keeps that period and
 * every later one from being locked (8c): the oldest of them is the one named.
 */
export const OpenRunNotice = ({ shownRun }: IOpenRunNoticeProps) => {
  const { t } = useTranslation('reconciliation');
  const run = useNewestOpenRun();
  if (!run) return null;
  if (run.kind === EReconciliationRunKind.Recalculation && run.id === shownRun?.id) return null;

  const [oldest] = run.openPeriods;
  const count = run.discrepancyCount ?? run.openDiscrepancyCount;
  return (
    <Callout title={t('runs.openNotice.title', { day: formatRunDay(run), count })} tone="warning">
      {t('runs.openNotice.notified')}
      {oldest ? ` ${t('runs.openNotice.period', { period: formatMonth(oldest.startDate) })}` : null}
    </Callout>
  );
};
