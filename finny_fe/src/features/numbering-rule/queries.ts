import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { getNumberingScreen, getVoucherTypeNumbering } from './api';

import type { ENumberingRowFilter } from '@finny/shared';

export const numberingRuleKeys = {
  all: ['numbering-rules'] as const,
  screens: () => [...numberingRuleKeys.all, 'screen'] as const,
  screen: (filter: ENumberingRowFilter) => [...numberingRuleKeys.screens(), filter] as const,
  voucherType: (id: string) => [...numberingRuleKeys.all, 'voucher-type', id] as const,
};

/** The rows under a filter; the rows on screen stay while the next filter loads. */
export const numberingScreenOptions = (filter: ENumberingRowFilter) =>
  queryOptions({
    queryKey: numberingRuleKeys.screen(filter),
    queryFn: async ({ signal }) => getNumberingScreen(filter, signal),
    placeholderData: keepPreviousData,
  });

/** Read each time Thiết lập opens: 4.10 may have changed the suggestion meanwhile. */
export const voucherTypeNumberingOptions = (id: string) =>
  queryOptions({
    queryKey: numberingRuleKeys.voucherType(id),
    queryFn: async ({ signal }) => getVoucherTypeNumbering(id, signal),
    staleTime: 0,
  });
