import { queryOptions } from '@tanstack/react-query';

import { getReportLineAccounts, getReportLines } from './api';

import type { EReportTemplate } from '@finny/shared';

export const reportLineKeys = {
  all: ['report-lines'] as const,
  lines: (template: EReportTemplate) => [...reportLineKeys.all, 'lines', template] as const,
  accounts: (lineId: string) => [...reportLineKeys.all, 'accounts', lineId] as const,
};

export const reportLineListOptions = (template: EReportTemplate) =>
  queryOptions({
    queryKey: reportLineKeys.lines(template),
    queryFn: async ({ signal }) => getReportLines(template, signal),
  });

/** Shared by the group, so another company may change them: read again each time a line opens. */
export const reportLineAccountsOptions = (lineId: string) =>
  queryOptions({
    queryKey: reportLineKeys.accounts(lineId),
    queryFn: async ({ signal }) => getReportLineAccounts(lineId, signal),
    staleTime: 0,
  });
