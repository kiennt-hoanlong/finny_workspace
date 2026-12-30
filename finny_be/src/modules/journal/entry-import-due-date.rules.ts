import { PARTNER_DEFAULT_PAYABLE_ACCOUNT, PARTNER_DEFAULT_RECEIVABLE_ACCOUNT } from '@finny/shared';
import { addDays } from '../../common/rules/calendar';
import type { TCreditDays } from '../partners/partner-credit-days.rules';

/**
 * The accounts whose due dates are worked out ("tự tính theo số ngày Phải thu", "… Phải trả"), with
 * every account under them, and the days of credit each goes by.
 */
const CREDIT_DAYS_BY_ACCOUNT = {
  [PARTNER_DEFAULT_RECEIVABLE_ACCOUNT]: 'receivableCreditDays',
  [PARTNER_DEFAULT_PAYABLE_ACCOUNT]: 'payableCreditDays',
} as const satisfies Record<string, keyof TCreditDays>;

export const ACCOUNTS_WITH_CREDIT_DAYS: readonly string[] = Object.keys(CREDIT_DAYS_BY_ACCOUNT);

export interface IImportDueDateAsk {
  accountCode: string;
  /** `YYYY-MM-DD`, as every day here. */
  postingDate: string;
  documentDate: string | null;
  /** Those that apply at the company; `null` for a line that names no partner. */
  terms: TCreditDays | null;
}

const findCreditDays = ({ accountCode, terms }: IImportDueDateAsk): number => {
  const [, field] =
    Object.entries(CREDIT_DAYS_BY_ACCOUNT).find(([code]) => accountCode.startsWith(code)) ?? [];
  return (field === undefined ? null : terms?.[field]) ?? 0;
};

/**
 * "Hạn thanh toán của dòng nhập bù" (QT-83): the posting date and the days of credit, none counting
 * as 0, but no day before the document. One typed by hand goes by the document date instead
 * (UC 4.2, field 16).
 */
export const composeImportDueDate = (ask: IImportDueDateAsk): string => {
  const { postingDate, documentDate } = ask;
  const dueDate = addDays(postingDate, findCreditDays(ask));
  return documentDate !== null && dueDate < documentDate ? documentDate : dueDate;
};
