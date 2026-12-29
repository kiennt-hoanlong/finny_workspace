import { EApiErrorCode } from '@finny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hasErrorCode } from '@/lib';

import {
  createPartnerBankAccount,
  deletePartnerBankAccount,
  updatePartnerBankAccount,
} from './api';
import { isPartnerRemoved } from './partner-error-text';
import { bankListOptions, partnerBankAccountListOptions, partnerKeys } from './queries';

/** The bank catalogue, for the bank picker of an account. */
export const useBanksQuery = () => useQuery(bankListOptions);

/** The accounts of a partner, the default one first. */
export const usePartnerBankAccountsQuery = (partnerId: string) =>
  useQuery(partnerBankAccountListOptions(partnerId));

/**
 * A write can move the default flag from one account to another, so the partner's whole list is
 * read again rather than patched in the cache. A failed write reads it again too: a 404, a 409 or
 * a timeout means the list on screen is out of date. A partner merged meanwhile
 * (`PARTNER_MERGED`) is read again as well, so that its page shows it merged. One deleted
 * meanwhile has no list left to read: its page keeps what it shows, with who deleted it.
 */
const useRefreshBankAccounts = () => {
  const queryClient = useQueryClient();
  return async (error: Error | null, { partnerId }: { partnerId: string }) => {
    if (isPartnerRemoved(error)) return;
    const accounts = partnerKeys.bankAccounts(partnerId);
    const stale = hasErrorCode(error, EApiErrorCode.PartnerMerged)
      ? [accounts, partnerKeys.detail(partnerId), partnerKeys.lists()]
      : [accounts];
    await Promise.all(stale.map(async (queryKey) => queryClient.invalidateQueries({ queryKey })));
  };
};

export const useCreatePartnerBankAccountMutation = () => {
  const refresh = useRefreshBankAccounts();
  return useMutation({
    mutationFn: createPartnerBankAccount,
    onSettled: async (_account, error, variables) => refresh(error, variables),
  });
};

export const useUpdatePartnerBankAccountMutation = () => {
  const refresh = useRefreshBankAccounts();
  return useMutation({
    mutationFn: updatePartnerBankAccount,
    onSettled: async (_account, error, variables) => refresh(error, variables),
  });
};

export const useDeletePartnerBankAccountMutation = () => {
  const refresh = useRefreshBankAccounts();
  return useMutation({
    mutationFn: deletePartnerBankAccount,
    onSettled: async (_result, error, variables) => refresh(error, variables),
  });
};
