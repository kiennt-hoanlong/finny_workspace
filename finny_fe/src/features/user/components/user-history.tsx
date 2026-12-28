import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { EMPTY_HISTORY_RANGE, RecordHistoryPanel } from '@/features/record-history';
import { useRoleNames } from '@/lib';

import { formatUserHistoryEntry } from '../history-format';
import { useUserHistoryQuery } from '../hooks';

/**
 * Tab "Lịch sử thay đổi" of the account page (FIN-01 UC 4.5 step 7): what was done to the account,
 * and the roles assigned and removed at the companies the viewer sees FIN-01 of.
 */
export const UserHistory = ({ id }: { id: string }) => {
  const { t } = useTranslation('user');
  const { inText } = useRoleNames();
  const [range, setRange] = useState(EMPTY_HISTORY_RANGE);
  const query = useUserHistoryQuery(id, range);

  return (
    <RecordHistoryPanel
      formatEntry={(entry) => formatUserHistoryEntry(entry, t, inText)}
      onRangeChange={setRange}
      query={query}
      range={range}
    />
  );
};
