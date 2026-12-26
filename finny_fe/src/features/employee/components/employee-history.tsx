import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { EMPTY_HISTORY_RANGE, RecordHistoryPanel } from '@/features/record-history';

import { formatEmployeeHistoryEntry } from '../history-format';
import { useEmployeeHistoryQuery } from '../hooks';

/** Tab "Lịch sử thay đổi" of an employee record (QT-34 e, Figma 739:103059). */
export const EmployeeHistory = ({ employeeId }: { employeeId: string }) => {
  const { t } = useTranslation('employee');
  const [range, setRange] = useState(EMPTY_HISTORY_RANGE);
  const query = useEmployeeHistoryQuery(employeeId, range);

  return (
    <RecordHistoryPanel
      formatEntry={(entry) => formatEmployeeHistoryEntry(entry, t)}
      onRangeChange={setRange}
      query={query}
      range={range}
      title={t('history.title')}
    />
  );
};
