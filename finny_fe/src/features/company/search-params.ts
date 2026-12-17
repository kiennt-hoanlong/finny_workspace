import { ECompanyStatus } from '@finny/shared';
import { parseAsStringLiteral } from 'nuqs';

/** URL state of the company list (FIN-01 UC 4.6, step 1): the status filter; none means all. */
export const companyListSearchParams = {
  status: parseAsStringLiteral(Object.values(ECompanyStatus)),
};
