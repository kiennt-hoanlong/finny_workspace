import { useEffect, useMemo, useRef } from 'react';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { createPartnerImport, getPartnerImportErrorRows, resolvePartnerImportRow } from './api';
import {
  isPartnerImportQueryOf,
  isPartnerImportRunning,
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
  IPartnerImportAssignedCodeQuery,
  IPartnerImportListQuery,
  IPartnerImportPendingRowQuery,
  IPartnerImportRowQuery,
} from '@finny/shared';

/**
 * Once an import that `shown` had running stops, reads again what it wrote: the imports and
 * their rows, the rows waiting for a choice and the partners. Two queries that see the same stop
 * share the reads.
 */
const useReadAgainWhenImportsStop = (shown: readonly IPartnerImport[] | undefined): void => {
  const queryClient = useQueryClient();
  const running = useRef<ReadonlySet<string>>(new Set());
  useEffect(() => {
    if (shown === undefined) {
      return;
    }
    const hasStopped = shown.some(
      (item) => running.current.has(item.id) && !isPartnerImportRunning(item),
    );
    running.current = new Set(shown.filter(isPartnerImportRunning).map(({ id }) => id));
    if (hasStopped) {
      void queryClient.invalidateQueries(
        { queryKey: partnerImportKeys.all },
        { cancelRefetch: false },
      );
      void queryClient.invalidateQueries(
        { queryKey: partnerKeys.lists() },
        { cancelRefetch: false },
      );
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
 * another page of the same import is read, never under another import.
 */
export const usePartnerImportRowsQuery = (
  partnerImport: IPartnerImport | undefined,
  filter: IPartnerImportRowQuery,
) => {
  const id = partnerImport?.id ?? '';
  return useQuery({
    ...partnerImportRowListOptions(id, filter),
    enabled: isFinished(partnerImport),
    placeholderData: (previous, previousQuery) =>
      previousQuery && isPartnerImportQueryOf(previousQuery.queryKey, id) ? previous : undefined,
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

/** "Tải tệp lỗi": reads the rows of the error file afresh each time the button is pressed. */
export const usePartnerImportErrorRowsMutation = () =>
  useMutation({ mutationFn: getPartnerImportErrorRows });

/**
 * "Tải lên": the new import is cached as it came. The list is read again even without an answer:
 * after a timeout or a 5xx the import may have been saved all the same.
 */
export const useCreatePartnerImportMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createPartnerImport,
    onSuccess: (created) => {
      queryClient.setQueryData(partnerImportKeys.detail(created.id), created);
    },
    onSettled: async () => queryClient.invalidateQueries({ queryKey: partnerImportKeys.lists() }),
  });
};

/** The "Dòng chờ chọn" tab. The page shown stays while another one is read. */
export const usePartnerImportPendingRowsQuery = (filter: IPartnerImportPendingRowQuery) =>
  useQuery({ ...partnerImportPendingRowListOptions(filter), placeholderData: keepPreviousData });

/** How many rows wait for a choice: the tab's label, and the "Nhập từ Excel" button. */
export const usePartnerImportPendingCountQuery = () =>
  useQuery({
    ...partnerImportPendingRowListOptions({ limit: 1 }),
    select: (page) => page.meta.total,
  });

/**
 * A decision moves the counts of its import and may create a partner or an alias. A row someone
 * else decided first (`PARTNER_IMPORT_ROW_DECIDED`) leaves the list too, so both outcomes read the
 * rows again.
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
