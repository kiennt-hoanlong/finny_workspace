import { EBooksVersion } from '@finny/shared';
import { createSerializer } from 'nuqs';

import {
  GENERAL_LEDGER_PATH,
  generalLedgerPath,
  journalEntryPath,
  misaEntryPath,
  SUB_LEDGER_PATH,
  subLedgerPath,
  TRACE_STATE,
} from '@/features/journal';

import { accountLedgerSearchParams } from './search-params';

import type { ILedgerDayRange, ILedgerLine } from '@finny/shared';

import type { IMisaListState } from '@/features/journal';

import type { TAccountLedgerParams, TPartnerScope, TSubLedgerFilters } from './search-params';

const { partnerScope: partnerScopeParam } = accountLedgerSearchParams;
/** Adds "Theo mã gốc" to the path of a ledger; the scope a ledger opens with is left out. */
const withPartnerScope = createSerializer({ partnerScope: partnerScopeParam });
const withLedgerParams = createSerializer(accountLedgerSearchParams);

/** "Sổ cái": the whole account. "Sổ chi tiết": the account narrowed by `TSubLedgerFilters`. */
export type TAccountLedgerKind = 'general' | 'sub';

/** The address of a ledger as it stands on screen: its version, account, days and filters. */
export const toAccountLedgerPath = (
  kind: TAccountLedgerKind,
  params: TAccountLedgerParams,
): string => withLedgerParams(kind === 'sub' ? SUB_LEDGER_PATH : GENERAL_LEDGER_PATH, params);

/** The ledger on screen, as its links need it. */
export interface ILedgerTraceContext {
  kind: TAccountLedgerKind;
  /** The address of the ledger itself. */
  path: string;
  /** The version of the books: every ledger it leads to is of the same one (UC 4.8 bước 1). */
  version: EBooksVersion;
  accountId: string;
  /** What "Sổ chi tiết" is narrowed to; nothing on "Sổ cái". */
  filters: TSubLedgerFilters;
  partnerScope: TPartnerScope;
  /** The days of the ledger. */
  days: ILedgerDayRange;
}

/** The entry of a row in the version of the books the row is of, its line brought out. */
export const getLedgerEntryPath = ({ id, entry, misa }: ILedgerLine): string =>
  misa ? misaEntryPath(entry.id, id) : journalEntryPath(entry.id, id);

/**
 * What a row hands to the page it opens: that a trace opened it, and in the MISA version this very
 * ledger, which an entry that leaves that version leads back to (UC 4.20 bước 4).
 */
export const getLedgerRowState = (
  { misa }: ILedgerLine,
  { path }: ILedgerTraceContext,
): typeof TRACE_STATE & Partial<IMisaListState> =>
  misa ? { ...TRACE_STATE, misaList: path } : TRACE_STATE;

/**
 * Where a row of a ledger leads (UC 4.9 bước 3, design 4.9-03): a row of "Sổ cái" with a partner
 * opens "Sổ chi tiết" of that partner over the same days, the row brought out; any other row opens
 * the page of its entry, its line brought out. The version is that of the row, whose line the other
 * one does not have: while a version just chosen loads, the rows on screen are of the one before.
 */
export const getLedgerLinePath = (line: ILedgerLine, context: ILedgerTraceContext): string =>
  context.kind === 'general' && line.partner
    ? subLedgerPath({
        account: context.accountId,
        partner: line.partner.id,
        from: context.days.from,
        to: context.days.to,
        line: line.id,
        version: line.misa ? EBooksVersion.Misa : EBooksVersion.Original,
      })
    : getLedgerEntryPath(line);

/**
 * The ledger whose closing balance is the opening balance on screen (UC 4.9, 1b): the same version,
 * account, partner, employee and cash source, read the same way, over the days before. The other
 * filters leave no balance to open (UC 4.7, 4a). Its balance is another one for a partner merged
 * once those days were locked (QT-37).
 */
export const getLedgerOpeningPath = (
  { kind, version, accountId, filters, partnerScope }: ILedgerTraceContext,
  before: ILedgerDayRange,
): string =>
  kind === 'sub'
    ? withPartnerScope(
        subLedgerPath({
          account: accountId,
          partner: filters.partner ?? undefined,
          employee: filters.employee ?? undefined,
          cashSource: filters.cashSource ?? undefined,
          ...before,
          version,
        }),
        { partnerScope },
      )
    : generalLedgerPath({ account: accountId, ...before, version });
