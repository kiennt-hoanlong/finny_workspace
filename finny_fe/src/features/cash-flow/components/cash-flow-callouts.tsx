import { useTranslation } from 'react-i18next';

import { formatMonth } from '@/features/journal';
import { formatVnd } from '@/lib';
import { Callout } from '@mindra-ui';

import { formatPeriods } from '../format';

import type { ICashFlowLineListMeta, TCashFlowPeriod } from '@finny/shared';

interface ICashFlowCalloutsProps {
  /** The periods of the company, newest first. */
  periods: readonly TCashFlowPeriod[];
  /** Those on screen. */
  chosen: readonly TCashFlowPeriod[];
  /** Of the lines read last, which may be those of the periods chosen before. */
  unclassified?: ICashFlowLineListMeta['unclassifiedByPeriod'];
}

/**
 * What a user who may post is asked to do with the periods (shown only to them, chốt 6b D2, D4;
 * Figma 1665:234745). Locked ones cannot change (3a, 1665:234640). Each open one with lines "Chưa
 * phân loại" has its own callout: they are to be sorted before it is locked (bước 1, 1709:199488).
 */
export const CashFlowCallouts = ({ periods, chosen, unclassified }: ICashFlowCalloutsProps) => {
  const { t } = useTranslation(['cashFlow', 'common']);

  if (chosen.every(({ isLocked }) => isLocked)) {
    return (
      <Callout title={t('callout.lockedTitle')} tone="destructive">
        {t('errors.PERIOD_LOCKED', { period: formatPeriods(chosen, periods) })}
      </Callout>
    );
  }
  const left = (unclassified ?? []).filter(({ period }) =>
    chosen.some(({ id }) => id === period.id),
  );
  return (
    <>
      {left.map(({ period, count, amount }) => (
        <Callout
          key={period.id}
          tone="warning"
          title={t('callout.unclassifiedTitle', {
            period: formatMonth(period.startDate),
            count,
            amount: formatVnd(amount, t),
          })}
        />
      ))}
    </>
  );
};
