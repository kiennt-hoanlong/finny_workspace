import { queryOptions, skipToken } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';

import { getAccountLedger, getPartyBalances, getTrialBalance } from './api';

import type { IPartyBalanceQuery, ITrialBalanceQuery } from '@finny/shared';

import type { TAccountLedgerRequest } from './types';

/** The ledgers and the balance tables of the working company. */
export const ledgerKeys = {
  /**
   * Under the keys of the entries: an entry posted, cancelled or reversed in this tab moves these
   * figures, and the hook that did it reads them again without knowing of this feature.
   */
  all: [...journalEntryKeys.all, 'ledger'] as const,
  account: (request: TAccountLedgerRequest | null) =>
    [...ledgerKeys.all, 'account', request] as const,
  trialBalance: (query: ITrialBalanceQuery | null) =>
    [...ledgerKeys.all, 'trial-balance', query] as const,
  partyBalances: (query: IPartyBalanceQuery | null) =>
    [...ledgerKeys.all, 'party-balances', query] as const,
};

// Each takes `null` while the filters do not say enough to ask: nothing is sent then.
// Every entry posted, by anyone, moves these figures: a page that opens asks for them again.

export const accountLedgerOptions = (request: TAccountLedgerRequest | null) =>
  queryOptions({
    queryKey: ledgerKeys.account(request),
    queryFn: request ? async ({ signal }) => getAccountLedger(request, signal) : skipToken,
    staleTime: 0,
  });

export const trialBalanceOptions = (query: ITrialBalanceQuery | null) =>
  queryOptions({
    queryKey: ledgerKeys.trialBalance(query),
    queryFn: query ? async ({ signal }) => getTrialBalance(query, signal) : skipToken,
    staleTime: 0,
  });

export const partyBalancesOptions = (query: IPartyBalanceQuery | null) =>
  queryOptions({
    queryKey: ledgerKeys.partyBalances(query),
    queryFn: query ? async ({ signal }) => getPartyBalances(query, signal) : skipToken,
    staleTime: 0,
  });
