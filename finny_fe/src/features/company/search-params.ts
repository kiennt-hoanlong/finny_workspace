import { ECompanyStatus } from '@finny/shared';
import { parseAsBoolean, parseAsString, parseAsStringLiteral } from 'nuqs';

/** URL state of the company list (UC 4.6, step 1): its search and filters; none means all. */
export const companyListSearchParams = {
  q: parseAsString.withDefault(''),
  status: parseAsStringLiteral(Object.values(ECompanyStatus)),
  evidenceMissing: parseAsBoolean.withDefault(false),
};
