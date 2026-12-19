import { APP_PATHS } from '@/constants';

/** "Danh mục › Loại tiền" (FIN-02 UC 4.13). */
export const CURRENCIES_PATH = APP_PATHS.currencies;

/** The search param that names the currency selected on the list (QT-93 a, b). */
export const SELECTED_CURRENCY_PARAM = 'currency';

/** Bảng 4.13a row 3: the choices of "Số chữ số thập phân", 0 to CURRENCY_MAX_DECIMALS. */
export const CURRENCY_DECIMAL_CHOICES = ['0', '1', '2', '3', '4'] as const;
