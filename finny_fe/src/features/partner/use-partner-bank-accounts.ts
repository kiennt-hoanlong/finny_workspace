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

import type { IPartnerBankAccount, ISavedPartnerBankAccount } from '@finny/shared';

import type { IUpdatePartnerBankAccountVariables } from './types';

/** The bank catalogue, for the bank picker of an account. */
export const useBanksQuery = () => useQuery(bankListOptions);

/** The accounts of a partner, the default one first and those no longer in use last. */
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
  return async (error: Error | null, { partnerId }: { partnerId: string }): Promise<void> => {
    if (isPartnerRemoved(error)) return;
    const accounts = partnerKeys.bankAccounts(partnerId);
    const stale = hasErrorCode(error, EApiErrorCode.PartnerMerged)
      ? [accounts, partnerKeys.detail(partnerId), partnerKeys.lists()]
      : [accounts];
    await Promise.all(stale.map(async (queryKey) => queryClient.invalidateQueries({ queryKey })));
  };
};

/**
 * A write to one account of a partner. `onDone` comes last, even once the page was left
 * (`useUpdatePartnerMutation`), with the partner's accounts as read again after the write; nobody
 * reads them again for a page that was left, so it then gets them as they were before. It does not
 * wait for the history of the partner. What a failed one reads again is not waited for either: the
 * refusal is told at once.
 */
const useBankAccountWrite = <TVariables extends { partnerId: string }, TWritten>(
  mutationFn: (variables: TVariables) => Promise<TWritten>,
  onDone: (written: TWritten, sent: TVariables, accounts: IPartnerBankAccount[]) => void,
) => {
  const queryClient = useQueryClient();
  const refresh = useRefreshBankAccounts();
  return useMutation({
    mutationFn,
    onSuccess: async (written, sent) => {
      void queryClient.invalidateQueries({ queryKey: partnerKeys.histories(sent.partnerId) });
      await refresh(null, sent);
      const { queryKey } = partnerBankAccountListOptions(sent.partnerId);
      onDone(written, sent, queryClient.getQueryData(queryKey) ?? []);
    },
    onError: (error, sent) => {
      void refresh(error, sent);
    },
  });
};

export const useCreatePartnerBankAccountMutation = (
  onDone: (added: ISavedPartnerBankAccount) => void,
) => useBankAccountWrite(createPartnerBankAccount, onDone);

export const useUpdatePartnerBankAccountMutation = (
  onDone: (
    saved: ISavedPartnerBankAccount,
    sent: IUpdatePartnerBankAccountVariables,
    accounts: IPartnerBankAccount[],
  ) => void,
) => useBankAccountWrite(updatePartnerBankAccount, onDone);

export const useDeletePartnerBankAccountMutation = (onDone: () => void) =>
  useBankAccountWrite(deletePartnerBankAccount, onDone);
