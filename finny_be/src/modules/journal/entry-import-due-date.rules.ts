import { dueDateCreditDaysField, EAccountDueDateSource } from '@finny/shared';
import { addDays } from '../../common/rules/calendar';
import type { TCreditDays } from '../partners/partner-credit-days.rules';

/** "Hạn thanh toán, tự tính theo số ngày Phải thu", "… Phải trả": the others are typed, or none. */
export const SOURCES_WITH_CREDIT_DAYS: EAccountDueDateSource[] = Object.values(
  EAccountDueDateSource,
).filter((source) => dueDateCreditDaysField(source) !== null);

export interface IImportDueDateAsk {
  /** Where FIN-02 says the due date of the account comes from. */
  dueDateSource: EAccountDueDateSource | null;
  /** `YYYY-MM-DD`, as every day here. */
  postingDate: string;
  documentDate: string | null;
  /** Those that apply at the company; `null` for a line that names no partner. */
  terms: TCreditDays | null;
}

const findCreditDays = ({ dueDateSource, terms }: IImportDueDateAsk): number => {
  const field = dueDateCreditDaysField(dueDateSource);
  return (field === null ? null : terms?.[field]) ?? 0;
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
