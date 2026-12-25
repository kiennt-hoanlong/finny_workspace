import { ECompanyStatus } from '@finny/shared';
import { parseAsBoolean, parseAsStringLiteral } from 'nuqs';

/** URL state of the company list (FIN-01 UC 4.6, step 1): its filters; none means all. */
export const companyListSearchParams = {
  status: parseAsStringLiteral(Object.values(ECompanyStatus)),
  evidenceMissing: parseAsBoolean.withDefault(false),
};
