import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import {
  getControlSettings,
  getPolicyYear,
  getRegulation,
  getRegulationOptions,
  getRegulations,
} from './api';

import type { IRegulationQuery } from '@finny/shared';

export const accountingPolicyKeys = {
  all: ['accounting-policy'] as const,
  regulations: () => [...accountingPolicyKeys.all, 'regulations'] as const,
  regulationList: (query: IRegulationQuery) =>
    [...accountingPolicyKeys.regulations(), 'list', query] as const,
  regulation: (id: string) => [...accountingPolicyKeys.regulations(), 'detail', id] as const,
  regulationOptions: () => [...accountingPolicyKeys.regulations(), 'options'] as const,
  year: (fiscalYearId: string) => [...accountingPolicyKeys.all, 'year', fiscalYearId] as const,
  settings: () => [...accountingPolicyKeys.all, 'settings'] as const,
};

export const regulationListOptions = (query: IRegulationQuery) =>
  queryOptions({
    queryKey: accountingPolicyKeys.regulationList(query),
    queryFn: async ({ signal }) => getRegulations(query, signal),
    placeholderData: keepPreviousData,
  });

export const regulationDetailOptions = (id: string) =>
  queryOptions({
    queryKey: accountingPolicyKeys.regulation(id),
    queryFn: async ({ signal }) => getRegulation(id, signal),
  });

export const regulationPickerOptions = () =>
  queryOptions({
    queryKey: accountingPolicyKeys.regulationOptions(),
    queryFn: async ({ signal }) => getRegulationOptions(signal),
    staleTime: 0,
  });

export const policyYearOptions = (fiscalYearId: string) =>
  queryOptions({
    queryKey: accountingPolicyKeys.year(fiscalYearId),
    queryFn: async ({ signal }) => getPolicyYear(fiscalYearId, signal),
  });

export const controlSettingsOptions = () =>
  queryOptions({
    queryKey: accountingPolicyKeys.settings(),
    queryFn: async ({ signal }) => getControlSettings(signal),
  });
