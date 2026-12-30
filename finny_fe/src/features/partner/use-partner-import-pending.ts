import { useRef, useState } from 'react';

import { useQueryStates } from 'nuqs';
import { useTranslation } from 'react-i18next';

import { useIsMounted } from '@/lib';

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
import { useResolvePartnerImportRowMutation } from './use-partner-import-resolve';
import {
  usePartnerImportPendingRowsQuery,
  usePartnerImportQuery,
  usePartnerImportsQuery,
} from './use-partner-imports';
import { usePartnerToast } from './use-partner-toast';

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
 * by import, and the choice sent for one of them, one at a time. What a choice did is told in the
 * corner of the screen, wherever the user is by then. A row that added no partner, or that someone
 * else decided first, is told above the cards: it left the list.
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
  const { showImportRowDecided } = usePartnerToast();
  const isMounted = useIsMounted();
  // Counts the lists the user moved to: what comes back for a choice made in an earlier one is not
  // told above the cards of this one, and the focus stays where the user is.
  const moves = useRef(0);
  const madeAt = useRef(0);
  const isListLeft = () => !isMounted() || madeAt.current !== moves.current;
  const resolution = useResolvePartnerImportRowMutation((saved) => {
    showImportRowDecided(saved, { isListLeft: isListLeft() });
  });
  const [decided, setDecided] = useState<IPartnerImportDecided | null>(null);
  const [failedRow, setFailedRow] = useState<IPartnerImportPendingRow>();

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
    madeAt.current = moves.current;
    resolution.mutate(
      { row, input },
      {
        onSuccess: (saved) => {
          if (isListLeft()) return;
          setDecided(saved);
          callbacks?.onSuccess?.();
        },
        onError: (error) => {
          if (isListLeft()) return;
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
    decidedRowId: decided?.row.id,
    notAddedText: decision?.tone === 'warning' ? decision.text : '',
    errorRowId: failedRow?.id,
    errorText,
    lostErrorText: isErrorLost ? errorText : '',
  };
};
