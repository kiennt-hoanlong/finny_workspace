import { queryOptions } from '@tanstack/react-query';

import { getMisaAccounts } from './api';

export const misaAccountKeys = {
  all: ['misa-accounts'] as const,
  list: () => [...misaAccountKeys.all, 'list'] as const,
};

/**
 * Every row of the lookup. Asked even when the browser says it is offline: the page then says the
 * network failed, with "Tải lại", instead of loading for ever (2.3 dòng 7).
 */
export const misaAccountListOptions = () =>
  queryOptions({
    queryKey: misaAccountKeys.list(),
    queryFn: async ({ signal }) => getMisaAccounts(signal),
    networkMode: 'always',
  });
