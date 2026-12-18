import { useTranslation } from 'react-i18next';

import { getVnTodayIso } from '@/lib';

import { useAccountingOverviewQuery } from '../../hooks';
import { formatMonth } from '../overview-period';

/**
 * "Thuộc kỳ đang mở 01/2027" under a posting date before today (Figma 739:60013): a back-dated
 * entry is taken without a reason as long as its period is open (QT-02 b). `null` otherwise.
 */
export const useOpenPeriodHint = (postingDate: string | null): string | null => {
  const { t } = useTranslation('journal');
  const { data } = useAccountingOverviewQuery();
  if (!postingDate || postingDate >= getVnTodayIso()) return null;
  const period = data?.periods.find(
    ({ startDate, endDate }) => startDate <= postingDate && postingDate <= endDate,
  );
  return period && !period.isLocked
    ? t('entryForm.general.openPeriod', { period: formatMonth(period.startDate) })
    : null;
};
