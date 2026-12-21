import { queryOptions } from '@tanstack/react-query';

import { getCurrencies } from './api';

export const currencyKeys = {
  all: ['currencies'] as const,
  list: () => [...currencyKeys.all, 'list'] as const,
};

/** The currencies of the group: the list page, and the choices of a cash source (Bảng 4.16 row 8). */
export const currencyListOptions = () =>
  queryOptions({
    queryKey: currencyKeys.list(),
    queryFn: async ({ signal }) => getCurrencies(signal),
  });
