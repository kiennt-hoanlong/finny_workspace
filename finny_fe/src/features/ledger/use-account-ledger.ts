import { useQueryStates } from 'nuqs';

import { useAccountLedgerQuery } from './hooks';
import {
  accountLedgerSearchParams,
  resolveLedgerDays,
  toAccountLedgerRequest,
} from './search-params';

import type { IAccountingOverview } from '@finny/shared';

import type { TAccountLedgerKind } from './ledger-trace';

/**
 * The address, the days and the lines of "Sổ cái" or "Sổ chi tiết", once the periods of the company
 * are known. "Sổ cái" leaves the partner and the cash source of the address alone: it is always the
 * whole account.
 */
export const useAccountLedger = (kind: TAccountLedgerKind, overview: IAccountingOverview) => {
  const [params, setParams] = useQueryStates(accountLedgerSearchParams);
  const partner = kind === 'sub' ? params.partner : null;
  const cashSource = kind === 'sub' ? params.cashSource : null;
  const days = resolveLedgerDays(overview.periods, overview.currentPeriodId, params);
  const { account, q, partnerScope } = params;
  const request = toAccountLedgerRequest({ account, q, partner, partnerScope, cashSource }, days);
  const ledger = useAccountLedgerQuery(request);
  return { params, setParams, partner, cashSource, days, request, ledger };
};
