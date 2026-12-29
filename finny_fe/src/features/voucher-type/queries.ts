import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { getVoucherType, getVoucherTypes } from './api';

import type { IVoucherTypeListQuery } from '@finny/shared';

export const voucherTypeKeys = {
  all: ['voucher-types'] as const,
  lists: () => [...voucherTypeKeys.all, 'list'] as const,
  list: (query: IVoucherTypeListQuery) => [...voucherTypeKeys.lists(), query] as const,
  detail: (id: string) => [...voucherTypeKeys.all, 'detail', id] as const,
  /** "Lưu" of a saved type, wherever it was pressed. */
  save: () => [...voucherTypeKeys.all, 'save'] as const,
};

/** The types under a search and filters; the rows on screen stay while the next ones load. */
export const voucherTypeListOptions = (query: IVoucherTypeListQuery) =>
  queryOptions({
    queryKey: voucherTypeKeys.list(query),
    queryFn: async ({ signal }) => getVoucherTypes(query, signal),
    placeholderData: keepPreviousData,
  });

export const voucherTypeDetailOptions = (id: string) =>
  queryOptions({
    queryKey: voucherTypeKeys.detail(id),
    queryFn: async ({ signal }) => getVoucherType(id, signal),
  });
