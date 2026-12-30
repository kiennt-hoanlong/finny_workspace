import { apiClient, apiNamedFileClient } from '@/lib';

import {
  accountLedgerPrintSchema,
  accountLedgerSchema,
  partyBalancesPrintSchema,
  partyBalancesSchema,
  trialBalancePrintSchema,
  trialBalanceSchema,
} from './schemas';

import type {
  IAccountLedger,
  IAccountLedgerPrint,
  IPartyBalanceQuery,
  IPartyBalances,
  IPartyBalancesPrint,
  ITrialBalance,
  ITrialBalancePrint,
  ITrialBalanceQuery,
} from '@finny/shared';

import type { INamedFile } from '@/lib';

import type { TAccountLedgerExportRequest, TAccountLedgerRequest } from './types';

const TRIAL_BALANCE_PATH = '/ledger/trial-balance';
const PARTY_BALANCES_PATH = '/ledger/party-balances';

const accountLedgerPath = (accountId: string): string =>
  `/ledger/accounts/${encodeURIComponent(accountId)}`;

/** A value left out, or empty, is not sent. A switch is sent only when it is on. */
const toQueryString = (query: Record<string, string | boolean | undefined>): string => {
  const given = Object.entries(query).flatMap(([name, value]) =>
    value ? [[name, String(value)]] : [],
  );
  return `?${new URLSearchParams(given).toString()}`;
};

/**
 * An export or a print takes the filters of its table in the query string, as the table itself does. The
 * body is empty JSON: this app's server only passes on a write that says it is JSON.
 */
const EXPORT_REQUEST = { method: 'POST', body: '{}' } satisfies RequestInit;

/** 5.1: "Sổ cái", and "Sổ chi tiết" once a filter narrows it. Not paged. */
export const getAccountLedger = async (
  { accountId, ...query }: TAccountLedgerRequest,
  signal?: AbortSignal,
): Promise<IAccountLedger> =>
  apiClient(`${accountLedgerPath(accountId)}${toQueryString(query)}`, accountLedgerSchema, {
    signal,
  });

/** 5.2: "Bảng cân đối số phát sinh" of whole periods. */
export const getTrialBalance = async (
  query: ITrialBalanceQuery,
  signal?: AbortSignal,
): Promise<ITrialBalance> =>
  apiClient(`${TRIAL_BALANCE_PATH}${toQueryString({ ...query })}`, trialBalanceSchema, { signal });

/** 5.3: "Số dư theo đối tượng" of one account. */
export const getPartyBalances = async (
  query: IPartyBalanceQuery,
  signal?: AbortSignal,
): Promise<IPartyBalances> =>
  apiClient(`${PARTY_BALANCES_PATH}${toQueryString({ ...query })}`, partyBalancesSchema, {
    signal,
  });

// "In" (UC 4.7 bước 7, UC 4.8 bước 7): a ledger or a table under the filters on screen. Each print is
// a line of the audit log, so a failed call is never sent again on its own.

export const printAccountLedger = async ({
  accountId,
  ...query
}: TAccountLedgerExportRequest): Promise<IAccountLedgerPrint> =>
  apiClient(
    `${accountLedgerPath(accountId)}/prints${toQueryString(query)}`,
    accountLedgerPrintSchema,
    EXPORT_REQUEST,
  );

export const printTrialBalance = async (query: ITrialBalanceQuery): Promise<ITrialBalancePrint> =>
  apiClient(
    `${TRIAL_BALANCE_PATH}/prints${toQueryString({ ...query })}`,
    trialBalancePrintSchema,
    EXPORT_REQUEST,
  );

export const printPartyBalances = async (query: IPartyBalanceQuery): Promise<IPartyBalancesPrint> =>
  apiClient(
    `${PARTY_BALANCES_PATH}/prints${toQueryString({ ...query })}`,
    partyBalancesPrintSchema,
    EXPORT_REQUEST,
  );

// 5.5: the Excel file of a table under the filters on screen. The server writes the file, names
// it and logs the export, so a failed call is never sent again on its own.

export const exportAccountLedger = async ({
  accountId,
  ...query
}: TAccountLedgerExportRequest): Promise<INamedFile> =>
  apiNamedFileClient(
    `${accountLedgerPath(accountId)}/export${toQueryString(query)}`,
    EXPORT_REQUEST,
  );

export const exportTrialBalance = async (query: ITrialBalanceQuery): Promise<INamedFile> =>
  apiNamedFileClient(`${TRIAL_BALANCE_PATH}/export${toQueryString({ ...query })}`, EXPORT_REQUEST);

export const exportPartyBalances = async (query: IPartyBalanceQuery): Promise<INamedFile> =>
  apiNamedFileClient(`${PARTY_BALANCES_PATH}/export${toQueryString({ ...query })}`, EXPORT_REQUEST);
