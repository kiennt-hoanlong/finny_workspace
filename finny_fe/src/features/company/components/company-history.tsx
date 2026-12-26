import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { EMPTY_HISTORY_RANGE, RecordHistoryPanel } from '@/features/record-history';

import { formatCompanyHistoryEntry } from '../history-format';
import { useCompanyHistoryQuery } from '../hooks';

import type { ICompanyDetail } from '@finny/shared';

/** Tab "Lịch sử thay đổi" of the company page (FIN-01 UC 4.6, step 9; Figma 823:12096). */
export const CompanyHistory = ({ company }: { company: ICompanyDetail }) => {
  const { t } = useTranslation('company');
  const [range, setRange] = useState(EMPTY_HISTORY_RANGE);
  const query = useCompanyHistoryQuery(company.id, range);

  return (
    <RecordHistoryPanel
      formatEntry={(entry) => formatCompanyHistoryEntry(entry, t)}
      formatNote={(count) => t('history.note', { count })}
      onRangeChange={setRange}
      query={query}
      range={range}
      title={t('history.title', { code: company.code })}
    />
  );
};
