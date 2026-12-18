import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { Callout } from '@mindra-ui';

import { formatPeriodMonth } from '../format';
import { useLedgerIntegrityQuery } from '../hooks';

interface ILedgerIncidentBannerProps {
  className?: string;
}

/**
 * UC 4.7, 2b (Figma 745:26090): while a tampering incident is open on the books of the working
 * company, every book says so above its tabs, and names the periods the incidents are of. Nothing
 * is shown when the books are sound, nor while the check is being read or could not be read: the
 * book itself still opens.
 */
export const LedgerIncidentBanner = ({ className }: ILedgerIncidentBannerProps) => {
  const { t } = useTranslation('journalBook');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const incidents = useLedgerIntegrityQuery().data?.openIncidents ?? [];
  // Oldest period first; two incidents of one period name it once.
  const firstDays = [...new Set(incidents.map(({ period }) => period.startDate))].sort();
  const [firstDay] = firstDays;

  if (firstDay === undefined) return null;
  const title =
    firstDays.length === 1
      ? t('incident.title', { company, period: formatPeriodMonth(firstDay) })
      : t('incident.titleMany', {
          company,
          periods: firstDays.map(formatPeriodMonth).join(', '),
        });
  return (
    <Callout className={className} title={title} tone="destructive">
      {t('incident.description')}
    </Callout>
  );
};
