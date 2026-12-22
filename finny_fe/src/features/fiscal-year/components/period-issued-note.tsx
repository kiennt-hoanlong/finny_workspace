import { useTranslation } from 'react-i18next';

import { Callout, formatIsoAsVnDate } from '@mindra-ui';

import { getPeriodLabel } from '../fiscal-year-view';

import type { IAccountingPeriodListItem, IFiscalYearDetail } from '@finny/shared';

interface IPeriodIssuedNoteProps {
  year: IFiscalYearDetail;
  periods: IAccountingPeriodListItem[];
}

/**
 * Figma 752:25193, 1475:268456: under the list, while a reopening of a year with its statements
 * issued waits for the CEO, why the period stays locked. Gone once nothing waits (1475:268688).
 */
export const PeriodIssuedNote = ({ year, periods }: IPeriodIssuedNoteProps) => {
  const { t } = useTranslation('fiscalYear');
  const waiting = periods.find((period) => period.pendingReopen !== null);
  if (year.fsIssuedOn === null || !waiting) return null;

  return (
    <Callout
      title={t('period.issuedTitle', { year: year.year, date: formatIsoAsVnDate(year.fsIssuedOn) })}
      tone="info"
    >
      {t('period.issuedNote', { period: getPeriodLabel(waiting.startDate) })}
    </Callout>
  );
};
