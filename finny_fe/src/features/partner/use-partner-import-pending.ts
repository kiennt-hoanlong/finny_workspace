import { useRef, useState } from 'react';

import { useQueryStates } from 'nuqs';
import { useTranslation } from 'react-i18next';

import {
  getPartnerImportDecision,
  getPartnerImportResolveErrorText,
  getPartnerImportRunOptions,
} from './import-pending';
import {
  PARTNER_IMPORT_MAX_PAGE_SIZE,
  PARTNER_IMPORT_PENDING_PAGE_SIZE,
  partnerImportSearchParams,
} from './import-search-params';
import { PARTNER_FILTER_ALL } from './search-params';
import { isPastLastPage, usePageWithinRange } from './use-page-within-range';
import {
  usePartnerImportPendingRowsQuery,
  usePartnerImportQuery,
  usePartnerImportsQuery,
  useResolvePartnerImportRowMutation,
} from './use-partner-imports';

import type { IPartnerImportPendingRow, TResolvePartnerImportRowInput } from '@finny/shared';

import type { IPartnerImportDecided } from './import-pending';
import type { TPartnerImportSourceFilter } from './import-search-params';

export interface IPartnerImportResolveCallbacks {
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
}

/** Sends the choice made for a row waiting for one. */
export type TPartnerImportRowResolver = (
  row: IPartnerImportPendingRow,
  input: TResolvePartnerImportRowInput,
  callbacks?: IPartnerImportResolveCallbacks,
) => void;

/**
 * The "Dòng chờ chọn" tab (UC 4.6 step 6): the rows waiting for a choice, narrowed by source and
 * by import, and the choice sent for one of them. One choice is sent at a time; its outcome
 * stays above the cards, as the row it was for leaves the list.
 */
export const usePartnerImportPending = () => {
  const { t } = useTranslation('partner');
  const [params, setParams] = useQueryStates(partnerImportSearchParams);
  const source = params.pendingSource === PARTNER_FILTER_ALL ? undefined : params.pendingSource;
  const rows = usePartnerImportPendingRowsQuery({
    page: params.pendingPage,
    limit: PARTNER_IMPORT_PENDING_PAGE_SIZE,
    importId: params.pendingRun || undefined,
    source,
  });
  // Only the imports with rows waiting, so an old one is offered too, not just the newest.
  const runs = usePartnerImportsQuery({
    page: 1,
    limit: PARTNER_IMPORT_MAX_PAGE_SIZE,
    source,
    hasPending: true,
  });
  const picked = usePartnerImportQuery(params.pendingRun || undefined);
  const resolution = useResolvePartnerImportRowMutation();
  const [decided, setDecided] = useState<IPartnerImportDecided | null>(null);
  const [failedRow, setFailedRow] = useState<IPartnerImportPendingRow>();
  // Counts the lists the user moved to: what comes back for a choice made in an earlier one is
  // dropped, as moving on drops an outcome already shown, and the focus stays where the user is.
  const moves = useRef(0);

  const decision = decided ? getPartnerImportDecision(decided, t) : null;
  const errorText =
    failedRow && resolution.isError
      ? getPartnerImportResolveErrorText(resolution.error, resolution.variables?.input.action, t)
      : '';
  // A row decided by someone else is gone from the refreshed list: its card cannot say why. While
  // another list loads, the row is not known to be gone.
  const isErrorLost =
    rows.data !== undefined && !rows.data.items.some((row) => row.id === failedRow?.id);

  const showPage = (page: number) => {
    void setParams({ pendingPage: page });
  };

  usePageWithinRange(rows, showPage);

  /** The outcome of a choice belongs to the list it was made in; the user moving on drops it. */
  const clearOutcome = () => {
    moves.current += 1;
    setDecided(null);
    setFailedRow(undefined);
  };

  const resolve: TPartnerImportRowResolver = (row, input, callbacks) => {
    setDecided(null);
    setFailedRow(undefined);
    const made = moves.current;
    resolution.mutate(
      { id: row.id, input },
      {
        onSuccess: (saved) => {
          if (made !== moves.current) return;
          setDecided({ row: saved, run: row.import, action: input.action });
          callbacks?.onSuccess?.();
        },
        onError: (error) => {
          if (made !== moves.current) return;
          setFailedRow(row);
          callbacks?.onError?.(error);
        },
      },
    );
  };

  return {
    rows,
    isPastLast: isPastLastPage(rows.data?.meta),
    // The imports of the source left, kept while those of the new one are read, are not offered.
    runOptions: getPartnerImportRunOptions(
      runs.isPlaceholderData ? [] : (runs.data?.items ?? []),
      picked.data,
      params.pendingRun,
    ),
    source: params.pendingSource,
    runId: params.pendingRun,
    setSource: (value: TPartnerImportSourceFilter) => {
      clearOutcome();
      void setParams({ pendingSource: value, pendingRun: '', pendingPage: 1 });
    },
    setRun: (id: string) => {
      clearOutcome();
      void setParams({ pendingRun: id, pendingPage: 1 });
    },
    setPage: (page: number) => {
      clearOutcome();
      showPage(page);
    },
    resolve,
    isResolving: resolution.isPending,
    decision,
    errorRowId: failedRow?.id,
    errorText,
    lostErrorText: isErrorLost ? errorText : '',
  };
};
