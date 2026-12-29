import { createSerializer } from 'nuqs';

import {
  generalLedgerPath,
  journalEntryPath,
  misaEntryPath,
  subLedgerPath,
} from '@/features/journal';

import { accountLedgerSearchParams } from './search-params';

import type { EBooksVersion, ILedgerDayRange, ILedgerLine } from '@finny/shared';

import type { TPartnerScope } from './search-params';

const { partnerScope: partnerScopeParam } = accountLedgerSearchParams;
/** Adds "Theo mã gốc" to the path of a ledger; the scope a ledger opens with is left out. */
const withPartnerScope = createSerializer({ partnerScope: partnerScopeParam });

/** "Sổ cái": the whole account. "Sổ chi tiết": the account narrowed to one partner, one cash source. */
export type TAccountLedgerKind = 'general' | 'sub';

/** The ledger on screen, as its links need it. */
export interface ILedgerTraceContext {
  kind: TAccountLedgerKind;
  /** The version of the books: every ledger it leads to is of the same one (UC 4.8 bước 1). */
  version: EBooksVersion;
  accountId: string;
  /** The partner "Sổ chi tiết" is narrowed to; `null` on "Sổ cái". */
  partnerId: string | null;
  partnerScope: TPartnerScope;
  /** The cash source it is narrowed to; `null` on "Sổ cái". */
  cashSourceId: string | null;
  /** The days of the ledger. */
  days: ILedgerDayRange;
}

/** The entry of a row in the version of the books the row is of, its line brought out. */
export const getLedgerEntryPath = ({ id, entry, misa }: ILedgerLine): string =>
  misa ? misaEntryPath(entry.id, id) : journalEntryPath(entry.id, id);

/**
 * Where a row of a ledger leads (UC 4.9 bước 3, design 4.9-03): a row of "Sổ cái" with a partner
 * opens "Sổ chi tiết" of that partner over the same days, the row brought out; any other row opens
 * the page of its entry, its line brought out.
 */
export const getLedgerLinePath = (line: ILedgerLine, context: ILedgerTraceContext): string =>
  context.kind === 'general' && line.partner
    ? subLedgerPath({
        account: context.accountId,
        partner: line.partner.id,
        from: context.days.from,
        to: context.days.to,
        line: line.id,
        version: context.version,
      })
    : getLedgerEntryPath(line);

/**
 * The ledger whose closing balance is the opening balance on screen (UC 4.9, 1b): the same version,
 * account, partner and cash source, read the same way, over the days before. Its balance is
 * another one for a partner merged once those days were locked (QT-37).
 */
export const getLedgerOpeningPath = (
  { kind, version, accountId, partnerId, partnerScope, cashSourceId }: ILedgerTraceContext,
  before: ILedgerDayRange,
): string =>
  kind === 'sub'
    ? withPartnerScope(
        subLedgerPath({
          account: accountId,
          partner: partnerId ?? undefined,
          cashSource: cashSourceId ?? undefined,
          ...before,
          version,
        }),
        { partnerScope },
      )
    : generalLedgerPath({ account: accountId, ...before, version });
