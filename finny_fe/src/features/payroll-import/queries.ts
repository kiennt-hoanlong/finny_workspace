import { queryOptions } from '@tanstack/react-query';

import { getPayrollImportById, getPayrollImportEntries, getPayrollImports } from './api';

import type { IPayrollImportEntryListQuery, IPayrollImportListQuery } from '@finny/shared';

export const payrollImportKeys = {
  all: ['payroll-imports'] as const,
  lists: () => [...payrollImportKeys.all, 'list'] as const,
  list: (query: IPayrollImportListQuery) => [...payrollImportKeys.lists(), query] as const,
  detail: (id: string) => [...payrollImportKeys.all, 'detail', id] as const,
  /** Under the import's key: whatever is done to the import reads its entries again. */
  entries: (id: string, query: IPayrollImportEntryListQuery) =>
    [...payrollImportKeys.detail(id), 'entries', query] as const,
};

// An entry of an import is edited, amended and cancelled on the screens of the entries, which know
// nothing of these keys, and the last entry cancelled cancels its import. So nothing here is
// trusted for a while: each is read again whenever a page that shows it opens.

export const payrollImportListOptions = (query: IPayrollImportListQuery) =>
  queryOptions({
    queryKey: payrollImportKeys.list(query),
    queryFn: async () => getPayrollImports(query),
    staleTime: 0,
  });

export const payrollImportDetailOptions = (id: string) =>
  queryOptions({
    queryKey: payrollImportKeys.detail(id),
    queryFn: async () => getPayrollImportById(id),
    staleTime: 0,
  });

export const payrollImportEntryListOptions = (id: string, query: IPayrollImportEntryListQuery) =>
  queryOptions({
    queryKey: payrollImportKeys.entries(id, query),
    queryFn: async () => getPayrollImportEntries(id, query),
    staleTime: 0,
  });
