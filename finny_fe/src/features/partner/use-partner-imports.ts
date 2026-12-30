import { useEffect, useMemo, useRef } from 'react';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { createPartnerImport, getPartnerImportErrorRows, resolvePartnerImportRow } from './api';
import {
  isPageOfList,
  isPartnerImportRunning,
  partnerImportAccountNoteListOptions,
  partnerImportAssignedCodeListOptions,
  partnerImportDetailOptions,
  partnerImportKeys,
  partnerImportListOptions,
  partnerImportPendingRowListOptions,
  partnerImportRowListOptions,
  partnerKeys,
} from './queries';

import type {
  IPartnerImport,
  IPartnerImportAccountNoteQuery,
  IPartnerImportAssignedCodeQuery,
  IPartnerImportListQuery,
  IPartnerImportPendingRowQuery,
  IPartnerImportRowQuery,
} from '@finny/shared';
import type { QueryClient, QueryFilters, QueryKey } from '@tanstack/react-query';

/**
 * The imports whose stop was read again, per client. Several queries can show one import and each
 * sees it stop; only the first reads again. An import that stops never runs again.
 */
const stopsReadAgain = new WeakMap<QueryClient, Set<string>>();

/** Marks the stops of `ids` read again, and answers whether one of them was not yet. */
const claimStops = (queryClient: QueryClient, ids: readonly string[]): boolean => {
  const claimed = stopsReadAgain.get(queryClient) ?? new Set<string>();
  stopsReadAgain.set(queryClient, claimed);
  const unclaimed = ids.filter((id) => !claimed.has(id));
  unclaimed.forEach((id) => claimed.add(id));
  return unclaimed.length > 0;
};

/**
 * `placeholderData` of a paged list: the page shown stays while another page of the same list is
 * read. Another filter shows nothing old, since its rows, empty text and pager would be wrong.
 */
const keepPageOf =
  (listKey: QueryKey) =>
  <TData>(previous: TData | undefined, previousQuery: { queryKey: QueryKey } | undefined) =>
    previousQuery && isPageOfList(previousQuery.queryKey, listKey) ? previous : undefined;

/**
 * Reads again what a stopped import wrote: the imports and their rows, the rows waiting for a
 * choice and the partners. A read already on its way was asked before the stop, and TanStack would
 * hand out its answer as fresh (to a query read for the first time even when told to cancel), so
 * those reads are cancelled first.
 */
const readAgainAfterStop = async (queryClient: QueryClient): Promise<void> => {
  const written: readonly QueryFilters[] = [
    { queryKey: partnerImportKeys.all },
    { queryKey: partnerKeys.lists() },
  ];
  await Promise.all(written.map(async (filters) => queryClient.cancelQueries(filters)));
  await Promise.all(written.map(async (filters) => queryClient.invalidateQueries(filters)));
};

/**
 * Once an import that `shown` had running stops, reads again what it wrote. A stop is read again
 * once, however many queries show it.
 */
const useReadAgainWhenImportsStop = (shown: readonly IPartnerImport[] | undefined): void => {
  const queryClient = useQueryClient();
  const running = useRef<ReadonlySet<string>>(new Set());
  useEffect(() => {
    if (shown === undefined) {
      return;
    }
    const stopped = shown
      .filter((item) => running.current.has(item.id) && !isPartnerImportRunning(item))
      .map(({ id }) => id);
    running.current = new Set(shown.filter(isPartnerImportRunning).map(({ id }) => id));
    if (claimStops(queryClient, stopped)) {
      void readAgainAfterStop(queryClient);
    }
  }, [shown, queryClient]);
};

/**
 * The imports, newest first, read again while one of them runs. One that stops is handled even
 * when no page shows it on its own.
 */
export const usePartnerImportsQuery = (filter: IPartnerImportListQuery) => {
  const query = useQuery({
    ...partnerImportListOptions(filter),
    placeholderData: keepPreviousData,
  });
  useReadAgainWhenImportsStop(query.data?.items);
  return query;
};

/** One import, read again while it runs. */
export const usePartnerImportQuery = (id: string | undefined) => {
  const query = useQuery({ ...partnerImportDetailOptions(id ?? ''), enabled: id !== undefined });
  const shown = useMemo(() => (query.data === undefined ? undefined : [query.data]), [query.data]);
  useReadAgainWhenImportsStop(shown);
  return query;
};

const isFinished = (partnerImport: IPartnerImport | undefined): partnerImport is IPartnerImport =>
  partnerImport !== undefined && !isPartnerImportRunning(partnerImport);

/**
 * The rows an import did not write, asked for once it has finished. A page stays shown while
 * another page of the same import and result is read.
 */
export const usePartnerImportRowsQuery = (
  partnerImport: IPartnerImport | undefined,
  filter: IPartnerImportRowQuery,
) => {
  const options = partnerImportRowListOptions(partnerImport?.id ?? '', filter);
  return useQuery({
    ...options,
    enabled: isFinished(partnerImport),
    placeholderData: keepPageOf(options.queryKey),
  });
};

/** "Dòng được tự cấp mã". Asked for once the import has finished. */
export const usePartnerImportAssignedCodesQuery = (
  partnerImport: IPartnerImport | undefined,
  filter: IPartnerImportAssignedCodeQuery,
) =>
  useQuery({
    ...partnerImportAssignedCodeListOptions(partnerImport?.id ?? '', filter),
    enabled: isFinished(partnerImport),
  });

/**
 * "Dòng chưa thêm được tài khoản ngân hàng". Asked for once the import has finished; a page stays
 * shown while another one is read.
 */
export const usePartnerImportAccountNotesQuery = (
  partnerImport: IPartnerImport | undefined,
  filter: IPartnerImportAccountNoteQuery,
) => {
  const options = partnerImportAccountNoteListOptions(partnerImport?.id ?? '', filter);
  return useQuery({
    ...options,
    enabled: isFinished(partnerImport),
    placeholderData: keepPageOf(options.queryKey),
  });
};

/** "Tải tệp lỗi": reads the rows of the error file afresh each time the button is pressed. */
export const usePartnerImportErrorRowsMutation = () =>
  useMutation({ mutationFn: getPartnerImportErrorRows });

/**
 * "Tải lên": the new import is cached as it came. The list is read again even without an answer:
 * after a timeout or a 5xx the import may have been saved all the same. The failure is told at once,
 * before that read ends.
 */
export const useCreatePartnerImportMutation = () => {
  const queryClient = useQueryClient();
  const readListsAgain = async (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey: partnerImportKeys.lists() });
  return useMutation({
    mutationFn: createPartnerImport,
    onSuccess: async (created) => {
      queryClient.setQueryData(partnerImportKeys.detail(created.id), created);
      await readListsAgain();
    },
    onError: () => {
      void readListsAgain();
    },
  });
};

/** The "Dòng chờ chọn" tab. A page stays shown while another page of the same filter is read. */
export const usePartnerImportPendingRowsQuery = (filter: IPartnerImportPendingRowQuery) => {
  const options = partnerImportPendingRowListOptions(filter);
  return useQuery({ ...options, placeholderData: keepPageOf(options.queryKey) });
};

/** How many rows wait for a choice: the tab's label, and the "Nhập từ Excel" button. */
export const usePartnerImportPendingCountQuery = () =>
  useQuery({
    ...partnerImportPendingRowListOptions({ limit: 1 }),
    select: (page) => page.meta.total,
  });

/**
 * A decision moves the counts of its import and may create a partner, or leave one another name and
 * an old code. A row someone else decided first (`PARTNER_IMPORT_ROW_DECIDED`) leaves the list too,
 * so both outcomes read the rows again.
 */
export const useResolvePartnerImportRowMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: resolvePartnerImportRow,
    onSettled: async () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: partnerImportKeys.all }),
        queryClient.invalidateQueries({ queryKey: partnerKeys.all }),
      ]),
  });
};
