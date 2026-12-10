import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createPartnerBankAccount,
  deletePartnerBankAccount,
  updatePartnerBankAccount,
} from './api';
import { bankListOptions, partnerBankAccountListOptions, partnerKeys } from './queries';

/** The bank catalogue, for the bank picker of an account. */
export const useBanksQuery = () => useQuery(bankListOptions);

/** The accounts of a partner, the default one first. */
export const usePartnerBankAccountsQuery = (partnerId: string) =>
  useQuery(partnerBankAccountListOptions(partnerId));

/**
 * A write can move the default flag from one account to another, so the partner's whole list is
 * read again rather than patched in the cache.
 */
const useRefreshBankAccounts = () => {
  const queryClient = useQueryClient();
  return async ({ partnerId }: { partnerId: string }) =>
    queryClient.invalidateQueries({ queryKey: partnerKeys.bankAccounts(partnerId) });
};

export const useCreatePartnerBankAccountMutation = () => {
  const refresh = useRefreshBankAccounts();
  return useMutation({
    mutationFn: createPartnerBankAccount,
    onSuccess: async (_account, variables) => refresh(variables),
  });
};

export const useUpdatePartnerBankAccountMutation = () => {
  const refresh = useRefreshBankAccounts();
  return useMutation({
    mutationFn: updatePartnerBankAccount,
    onSuccess: async (_account, variables) => refresh(variables),
  });
};

export const useDeletePartnerBankAccountMutation = () => {
  const refresh = useRefreshBankAccounts();
  return useMutation({
    mutationFn: deletePartnerBankAccount,
    onSuccess: async (_result, variables) => refresh(variables),
  });
};
