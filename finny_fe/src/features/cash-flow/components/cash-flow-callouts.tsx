import { useTranslation } from 'react-i18next';

import { formatMonth } from '@/features/journal';
import { formatVnd } from '@/lib';
import { Callout } from '@mindra-ui';

import type { ICashFlowLineListMeta, TCashFlowPeriod } from '@finny/shared';

interface ICashFlowCalloutsProps {
  period: TCashFlowPeriod;
  /** Of the period on screen; left out while its lines are read. */
  unclassified?: ICashFlowLineListMeta['unclassified'];
}

/**
 * What a user who may post is asked to do with the period (shown only to them, chốt 6b D2, D4):
 * a locked period cannot change (ngoại lệ 3a, Figma 1475:297427); an open one with lines
 * "Chưa phân loại" should be sorted before it is locked (bước 1, Figma 743:75439).
 */
export const CashFlowCallouts = ({ period, unclassified }: ICashFlowCalloutsProps) => {
  const { t } = useTranslation(['cashFlow', 'common']);
  const month = formatMonth(period.startDate);

  if (period.isLocked) {
    return (
      <Callout title={t('callout.lockedTitle')} tone="destructive">
        {t('errors.PERIOD_LOCKED', { period: month })}
      </Callout>
    );
  }
  if (!unclassified || unclassified.count === 0) return null;
  return (
    <Callout
      tone="warning"
      title={t('callout.unclassifiedTitle', {
        period: month,
        count: unclassified.count,
        amount: formatVnd(unclassified.amount, t),
      })}
    >
      {t('callout.unclassifiedHint')}
    </Callout>
  );
};
