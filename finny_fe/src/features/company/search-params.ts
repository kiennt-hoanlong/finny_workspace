import { ECompanyStatus } from '@finny/shared';
import { parseAsBoolean, parseAsString, parseAsStringLiteral } from 'nuqs';

import type { inferParserType } from 'nuqs';

/** URL state of the company list (UC 4.6, step 1): its search and filters; none means all. */
export const companyListSearchParams = {
  q: parseAsString.withDefault(''),
  status: parseAsStringLiteral(Object.values(ECompanyStatus)),
  evidenceMissing: parseAsBoolean.withDefault(false),
};

/** Whether the list the URL describes leaves any company out. */
export const isCompanyListFiltered = ({
  q,
  status,
  evidenceMissing,
}: inferParserType<typeof companyListSearchParams>): boolean =>
  q.trim() !== '' || status !== null || evidenceMissing;
