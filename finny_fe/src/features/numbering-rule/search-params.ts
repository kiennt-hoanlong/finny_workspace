import { ENumberingRowFilter } from '@finny/shared';
import { parseAsStringLiteral } from 'nuqs';

/** 4.17 bước 1: the filter by state, all rows by default. */
export const numberingPageSearchParams = {
  filter: parseAsStringLiteral(Object.values(ENumberingRowFilter)).withDefault(
    ENumberingRowFilter.All,
  ),
};
