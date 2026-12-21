import { parseAsString } from 'nuqs';

import { SELECTED_CURRENCY_PARAM } from './config';

/** URL state of the list: the currency selected after a write. */
export const currencyPageSearchParams = {
  [SELECTED_CURRENCY_PARAM]: parseAsString,
};
