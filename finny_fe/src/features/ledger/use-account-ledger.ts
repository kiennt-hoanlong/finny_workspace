import { useQueryStates } from 'nuqs';

import { useAccountLedgerQuery } from './hooks';
import {
  accountLedgerSearchParams,
  getSubLedgerFilters,
  NO_SUB_LEDGER_FILTERS,
  resolveLedgerDays,
  toAccountLedgerRequest,
} from './search-params';

import type { IAccountingOverview } from '@finny/shared';

import type { TAccountLedgerKind } from './ledger-trace';

/**
 * The address, the days and the lines of "Sổ cái" or "Sổ chi tiết", once the periods of the company
 * are known. "Sổ cái" leaves the filters of "Sổ chi tiết" in the address alone: it is always the
 * whole account.
 */
export const useAccountLedger = (kind: TAccountLedgerKind, overview: IAccountingOverview) => {
  const [params, setParams] = useQueryStates(accountLedgerSearchParams);
  const filters = kind === 'sub' ? getSubLedgerFilters(params) : NO_SUB_LEDGER_FILTERS;
  const days = resolveLedgerDays(overview.periods, overview.currentPeriodId, params);
  const request = toAccountLedgerRequest({ ...params, filters }, days);
  const ledger = useAccountLedgerQuery(request);
  return { params, setParams, filters, days, request, ledger };
};
