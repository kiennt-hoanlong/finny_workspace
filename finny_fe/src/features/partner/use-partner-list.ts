import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { exportPartners } from './api';
import { partnerListOptions } from './queries';
import { partnerListSearchParams } from './search-params';

import type { IPartnerListQuery } from '@finny/shared';

/** Search text, filters and page of the partner list, kept in the URL. */
export const usePartnerListParams = () => useQueryStates(partnerListSearchParams);

/** The previous page stays on screen while the next one loads, so a table does not flash empty. */
export const usePartnersQuery = (filter: IPartnerListQuery) =>
  useQuery({ ...partnerListOptions(filter), placeholderData: keepPreviousData });

/** "Xuất ra Excel": the rows go to the file, never to the cache, the mutation's included. */
export const useExportPartnersMutation = () =>
  useMutation({ mutationFn: exportPartners, gcTime: 0 });
