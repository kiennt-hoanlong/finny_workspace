import { APP_PATHS } from '@/constants';

/** "Danh mục › Đánh số chứng từ" (FIN-02 UC 4.17). */
export const NUMBERING_RULES_PATH = APP_PATHS.numberingRules;

/** QT-73 h: the first rule of a company takes effect on the first day of daily work on Finny. */
export const FIRST_NUMBERING_DATE = '2027-01-01';

/** The key of the journal entry numbers row, which has no voucher type (QT-75). */
export const JOURNAL_ROW_KEY = 'journal';
