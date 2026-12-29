import type { IPartnerCompanySettingValues } from '@finny/shared';

export type TCreditDays = Pick<
  IPartnerCompanySettingValues,
  'receivableCreditDays' | 'payableCreditDays'
>;

/**
 * QT-09 b: the days of credit of a partner at a company, each side by itself: those the company
 * set, else the partner's own. `0` is a term: due on the first day.
 */
export const toAppliedCreditDays = (
  saved: TCreditDays | null | undefined,
  partner: TCreditDays,
): TCreditDays => ({
  receivableCreditDays: saved?.receivableCreditDays ?? partner.receivableCreditDays,
  payableCreditDays: saved?.payableCreditDays ?? partner.payableCreditDays,
});
