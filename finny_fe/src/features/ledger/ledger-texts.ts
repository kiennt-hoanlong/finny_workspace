import { formatIsoAsVnDate } from '@mindra-ui';

import type { IAccountLedger, ILedgerLine } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TPartnerCodeMode } from './search-params';

// What the rows of a ledger say, on screen and on paper alike.

/** A balance before days that do not start a period is named by its last day (design 4.7, D3). */
export const getOpeningLabel = ({ range }: IAccountLedger, t: TFunction<'ledger'>): string =>
  range.startsPeriod || !range.previousRange
    ? t('ledger.opening')
    : t('ledger.balanceUntil', { day: formatIsoAsVnDate(range.previousRange.to) });

export const getClosingLabel = ({ range }: IAccountLedger, t: TFunction<'ledger'>): string =>
  range.endsPeriod
    ? t('ledger.closing')
    : t('ledger.balanceUntil', { day: formatIsoAsVnDate(range.to) });

/** "BT-2027-00002 · PKT-2027-00002". */
export const getEntryText = ({ entry }: ILedgerLine, t: TFunction<'ledger'>): string =>
  entry.documentNumber
    ? t('ledger.entry', { entry: entry.entryNumber, document: entry.documentNumber })
    : entry.entryNumber;

/**
 * The text of a line. By "Mã lúc ghi sổ" (design 4.9-03), one posted under another code than its
 * partner has now says that code first.
 */
export const getLineText = (
  { payrollMasked, description, partner }: ILedgerLine,
  partnerCode: TPartnerCodeMode,
  t: TFunction<'ledger'>,
): string => {
  const text = payrollMasked ? t('payrollMasked') : (description ?? '');
  return partnerCode === 'posted' && partner && partner.postedCode !== partner.code
    ? t('ledger.postedCode', { code: partner.postedCode, description: text })
    : text;
};

/** In place of the lines: none in the days (UC 4.7, 3a), or none the search keeps. */
export const getNoLinesText = ({ lineCount }: IAccountLedger, t: TFunction<'ledger'>): string =>
  lineCount === 0 ? t('ledger.noLines') : t('common:list.noMatch');
