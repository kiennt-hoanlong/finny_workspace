import { useEffect, useRef } from 'react';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { createPartnerImport, resolvePartnerImportRow } from './api';
import {
  isPartnerImportRunning,
  partnerImportAssignedCodeListOptions,
  partnerImportDetailOptions,
  partnerImportErrorRowsOptions,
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

/** The imports, newest first; read again while one of them runs. */
export const usePartnerImportsQuery = (filter: IPartnerImportListQuery) =>
  useQuery(partnerImportListOptions(filter));

/**
 * One import, read again while it runs. When it stops, what it wrote is read again: the imports,
 * the rows waiting for a choice and the partners.
 */
export const usePartnerImportQuery = (id: string | undefined) => {
  const queryClient = useQueryClient();
  const query = useQuery({ ...partnerImportDetailOptions(id ?? ''), enabled: id !== undefined });
  const isRunning = query.data !== undefined && isPartnerImportRunning(query.data);
  const last = useRef({ id, isRunning });
  useEffect(() => {
    if (last.current.id === id && last.current.isRunning && !isRunning) {
      void queryClient.invalidateQueries({ queryKey: partnerImportKeys.all });
      void queryClient.invalidateQueries({ queryKey: partnerKeys.lists() });
    }
    last.current = { id, isRunning };
  }, [id, isRunning, queryClient]);
  return query;
};

const isFinished = (partnerImport: IPartnerImport | undefined): partnerImport is IPartnerImport =>
  partnerImport !== undefined && !isPartnerImportRunning(partnerImport);

/** The rows an import did not write. Asked for once it has finished. */
export const usePartnerImportRowsQuery = (
  partnerImport: IPartnerImport | undefined,
  filter: IPartnerImportRowQuery,
) =>
  useQuery({
    ...partnerImportRowListOptions(partnerImport?.id ?? '', filter),
    enabled: isFinished(partnerImport),
  });

/** "Dòng được tự cấp mã". Asked for once the import has finished. */
export const usePartnerImportAssignedCodesQuery = (
  partnerImport: IPartnerImport | undefined,
  filter: IPartnerImportAssignedCodeQuery,
) =>
  useQuery({
    ...partnerImportAssignedCodeListOptions(partnerImport?.id ?? '', filter),
    enabled: isFinished(partnerImport),
  });

/** "Tải tệp lỗi": reads the rows of the error file when the button is pressed. */
export const usePartnerImportErrorRowsMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => queryClient.query(partnerImportErrorRowsOptions(id)),
  });
};

/** "Tải lên": the new import is cached as it came, and the list is read again. */
export const useCreatePartnerImportMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createPartnerImport,
    onSuccess: async (created) => {
      queryClient.setQueryData(partnerImportKeys.detail(created.id), created);
      await queryClient.invalidateQueries({ queryKey: partnerImportKeys.lists() });
    },
  });
};

/** The "Dòng chờ chọn" tab. */
export const usePartnerImportPendingRowsQuery = (filter: IPartnerImportPendingRowQuery) =>
  useQuery(partnerImportPendingRowListOptions(filter));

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
