import { useQueryStates } from 'nuqs';

import { useAccountingOverviewQuery } from '@/features/journal';

import { generalJournalSearchParams } from './search-params';

/**
 * Version, period, search text, marks and page of "Sổ Nhật ký chung", kept in the URL. A period the
 * working company does not have, left in the address by another company, counts as none: the
 * backend refuses it, and no retry would help.
 */
export const useGeneralJournalParams = () => {
  const [params, setParams] = useQueryStates(generalJournalSearchParams);
  const periods = useAccountingOverviewQuery().data?.periods;
  const isUnknown = periods !== undefined && !periods.some(({ id }) => id === params.period);

  return [isUnknown ? { ...params, period: null } : params, setParams] as const;
};
