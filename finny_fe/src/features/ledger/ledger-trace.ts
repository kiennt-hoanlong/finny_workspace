import { generalLedgerPath, journalEntryPath, subLedgerPath } from '@/features/journal';

import type { ILedgerDayRange, ILedgerLine } from '@finny/shared';

/** "Sổ cái": the whole account. "Sổ chi tiết": the account narrowed to one partner. */
export type TAccountLedgerKind = 'general' | 'sub';

/** The ledger on screen, as its links need it. */
export interface ILedgerTraceContext {
  kind: TAccountLedgerKind;
  accountId: string;
  /** The partner "Sổ chi tiết" is narrowed to; `null` on "Sổ cái". */
  partnerId: string | null;
  /** The days of the ledger. */
  days: ILedgerDayRange;
}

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
      })
    : journalEntryPath(line.entry.id, line.id);

/**
 * The ledger whose closing balance is the opening balance on screen (UC 4.9, 1b): the same
 * account, and partner, over the days before.
 */
export const getLedgerOpeningPath = (
  { kind, accountId, partnerId }: ILedgerTraceContext,
  before: ILedgerDayRange,
): string =>
  kind === 'sub'
    ? subLedgerPath({ account: accountId, partner: partnerId ?? undefined, ...before })
    : generalLedgerPath({ account: accountId, ...before });
