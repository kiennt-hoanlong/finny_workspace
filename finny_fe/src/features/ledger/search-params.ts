import { ELedgerPartnerScope } from '@finny/shared';
import { parseAsBoolean, parseAsString, parseAsStringLiteral } from 'nuqs';

import { toVersionAsk } from '@/features/journal';
import { booksVersionParser } from '@/features/journal-book';
import { parseAsIsoDay } from '@/lib';

import type { EBooksVersion, IAccountingOverviewPeriod, ILedgerDayRange } from '@finny/shared';

import type { TAccountLedgerRequest } from './types';

// `version`, `fromPeriod`, `toPeriod`, `account`, `partner`, `cashSource`, `from`, `to`, `q` and
// `line` are what the links of the other screens write: see `partyBalancesPath`,
// `generalLedgerPath` and `subLedgerPath` of `@/features/journal`. `zero`, `partnerCode` and
// `partnerScope` only live on their page.

/** What the two tabs of "Số dư" share: each opens on the version and the periods of the other. */
export const balancesSearchParams = {
  fromPeriod: parseAsString,
  toPeriod: parseAsString,
  version: booksVersionParser,
};

/** URL state of "Bảng cân đối số phát sinh". */
export const trialBalanceSearchParams = {
  ...balancesSearchParams,
  /** "Hiện tài khoản không có số" (UC 4.8, 2a). */
  zero: parseAsBoolean.withDefault(false),
};

/** URL state of "Số dư theo đối tượng". */
export const partyBalancesSearchParams = {
  ...balancesSearchParams,
  /** The id of the account. */
  account: parseAsString,
};

/** The two ends of the periods on screen, the earlier one first. */
export interface IPeriodRange {
  from: IAccountingOverviewPeriod;
  to: IAccountingOverviewPeriod;
}

/**
 * The periods the address asks for. An end it leaves out, or names with an id the company does not
 * have, takes the other end; with neither, both are the current period. Ends given the wrong way
 * round are swapped, so the range sent is never empty. `null` for a company without any period.
 */
export const resolvePeriodRange = (
  periods: readonly IAccountingOverviewPeriod[],
  currentPeriodId: string | null,
  asked: { fromPeriod: string | null; toPeriod: string | null },
): IPeriodRange | null => {
  const find = (id: string | null): IAccountingOverviewPeriod | undefined =>
    periods.find((period) => period.id === id);
  const current = find(currentPeriodId) ?? periods[0];
  const from = find(asked.fromPeriod) ?? find(asked.toPeriod) ?? current;
  const to = find(asked.toPeriod) ?? from;
  if (!from || !to) return null;
  return from.startDate <= to.startDate ? { from, to } : { from: to, to: from };
};

/**
 * What the address takes when one end of the range is chosen: the other end follows when it would
 * fall on the wrong side, so "Từ kỳ" never ends up after "Đến kỳ".
 */
export const movePeriodRange = (
  range: IPeriodRange,
  end: keyof IPeriodRange,
  chosen: IAccountingOverviewPeriod,
): { fromPeriod: string; toPeriod: string } => {
  const next = { ...range, [end]: chosen };
  const isOrdered = next.from.startDate <= next.to.startDate;
  return {
    fromPeriod: isOrdered ? next.from.id : chosen.id,
    toPeriod: isOrdered ? next.to.id : chosen.id,
  };
};

/** "Hiện mã đối tác" of "Sổ chi tiết" (UC 4.7 bước 4): the code a partner has now, or had. */
export const PARTNER_CODE_MODES = ['current', 'posted'] as const;

export type TPartnerCodeMode = (typeof PARTNER_CODE_MODES)[number];

/**
 * How "Sổ chi tiết" reads its partner: with the partners merged into it, or "Theo mã gốc", only what
 * was posted for that very partner (UC 4.7, 4d).
 */
export const PARTNER_SCOPES = ['kept', 'original'] as const;

export type TPartnerScope = (typeof PARTNER_SCOPES)[number];

/**
 * URL state of "Sổ cái" and of "Sổ chi tiết". Days are `YYYY-MM-DD`. "Sổ cái" reads only `version`,
 * `account`, `from`, `to` and `q`; `partner` narrows "Sổ chi tiết" to one partner, read as
 * `partnerScope` says, `cashSource` to one cash source, and `line` is the line a trace brought the
 * reader to (UC 4.9 bước 3).
 */
export const accountLedgerSearchParams = {
  version: booksVersionParser,
  account: parseAsString,
  from: parseAsIsoDay,
  to: parseAsIsoDay,
  q: parseAsString.withDefault(''),
  partner: parseAsString,
  cashSource: parseAsString,
  line: parseAsString,
  partnerCode: parseAsStringLiteral(PARTNER_CODE_MODES).withDefault('current'),
  partnerScope: parseAsStringLiteral(PARTNER_SCOPES).withDefault('kept'),
};

/**
 * The days of a ledger: those of the address. An end it leaves out is that of the period the other
 * end falls in; with neither, both are those of the current period. Days given the wrong way round
 * are swapped, as the periods of the balances are: the form never writes them so, a hand-edited
 * address may. `null` for a company without any period and an address without days.
 */
export const resolveLedgerDays = (
  periods: readonly IAccountingOverviewPeriod[],
  currentPeriodId: string | null,
  asked: { from: string | null; to: string | null },
): ILedgerDayRange | null => {
  const day = asked.from ?? asked.to;
  const period =
    periods.find(({ startDate, endDate }) => day !== null && startDate <= day && day <= endDate) ??
    periods.find(({ id }) => id === currentPeriodId) ??
    periods[0];
  const from = asked.from ?? period?.startDate;
  const to = asked.to ?? period?.endDate;
  if (!from || !to) return null;
  return from <= to ? { from, to } : { from: to, to: from };
};

interface IAccountLedgerAsk {
  version: EBooksVersion;
  account: string | null;
  q: string;
  partner: string | null;
  /** Says nothing without a partner. */
  partnerScope: TPartnerScope;
  cashSource: string | null;
}

/** What `GET /ledger/accounts/:accountId` is asked for. `null` until there is an account. */
export const toAccountLedgerRequest = (
  { version, account, q, partner, partnerScope, cashSource }: IAccountLedgerAsk,
  days: ILedgerDayRange | null,
): TAccountLedgerRequest | null => {
  if (!account || !days) return null;
  return {
    accountId: account,
    from: days.from,
    to: days.to,
    ...(q.trim() ? { q: q.trim() } : {}),
    ...(partner ? { partnerId: partner } : {}),
    ...(partner && partnerScope === 'original'
      ? { partnerScope: ELedgerPartnerScope.OriginalOnly }
      : {}),
    ...(cashSource ? { fundSourceId: cashSource } : {}),
    ...toVersionAsk(version),
  };
};
