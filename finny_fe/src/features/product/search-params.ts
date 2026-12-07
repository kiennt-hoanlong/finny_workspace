import { parseAsInteger, parseAsString } from 'nuqs';

/** URL state of the product list. */
export const productSearchParams = {
  page: parseAsInteger.withDefault(1),
  q: parseAsString.withDefault(''),
};
