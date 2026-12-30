import { useMemo } from 'react';

import { useAccountListQuery } from '@/features/account';

import type { IAccountListFilter, IAccountView } from '@finny/shared';

import type { ILookupOption } from '@mindra-ui';

/** A line of an entry takes a leaf in use whose posting is not locked (FIN-02 QT-07, QT-64). */
export const POSTING_ACCOUNT_FILTER: IAccountListFilter = {
  isPostable: true,
  postingLocked: false,
};

/** Every account in use: what a book or a balance is read by. */
const ACCOUNTS_IN_USE: IAccountListFilter = {};

export interface IAccountOptions {
  /** By code, as the chart lists them. */
  options: ILookupOption[];
  /** The account of an option: what it tracks decides the other cells of a line. */
  findAccount: (id: string | null) => IAccountView | undefined;
  isLoading: boolean;
  error: Error | null;
}

/**
 * The chart sends the parents of a row a filter finds too, to place it in the tree (FIN-02 UC 4.1
 * bước 4): a lookup offers only the rows that meet the filter themselves.
 */
const isOffered = (account: IAccountView, filter: IAccountListFilter): boolean =>
  (filter.isPostable === undefined || account.isPostable === filter.isPostable) &&
  (filter.postingLocked === undefined || account.postingLocked === filter.postingLocked);

/** The account of the chart a lookup would offer; `undefined` for one it does not. */
export const findOffered = (
  chart: IAccountView[],
  filter: IAccountListFilter,
  id: string | null | undefined,
): IAccountView | undefined =>
  chart.find((account) => account.id === id && isOffered(account, filter));

/**
 * The accounts a lookup offers, read once for every picker and every cell under the same filter.
 * The chart is short enough to come whole: the lookup searches it as the user types.
 */
export const useAccountOptions = (
  filter: IAccountListFilter = ACCOUNTS_IN_USE,
): IAccountOptions => {
  const { data, isPending, error } = useAccountListQuery(filter);

  return useMemo(() => {
    const accounts = (data ?? []).filter((account) => isOffered(account, filter));
    const byId = new Map(accounts.map((account) => [account.id, account]));
    return {
      options: accounts.map(({ id, code, name }) => ({ value: id, code, name })),
      findAccount: (id) => (id === null ? undefined : byId.get(id)),
      isLoading: isPending,
      error,
    };
  }, [data, filter, isPending, error]);
};
