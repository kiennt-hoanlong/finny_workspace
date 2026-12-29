import { filterTypedCode } from '@/lib';

import type { ChangeEvent } from 'react';

/** A character of a number of days, and the signs "Lưu" refuses by name (UC 4.2 5d, UC 4.7 3c). */
const TYPED_DAYS_PATTERN = /[\d.,-]/;

/**
 * The change of a box of credit days: a letter is not taken as it is typed (FIN-01 mục 6 dòng 22 c).
 * Runs before the form reads the box.
 */
export const filterTypedDays = (event: ChangeEvent<HTMLInputElement>): void => {
  filterTypedCode(event, TYPED_DAYS_PATTERN);
};
