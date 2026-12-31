import { getVnTodayIso } from '@/lib';

import { toAuditLogQuery } from './filter-rules';
import { useAuditLogParams } from './hooks';
import { toAuditLogFilter } from './search-params';

import type { IAuditLogQuery } from '@finny/shared';

/**
 * The filters the list on screen is under, as "Xuất Excel" takes them (FIN-21 UC-04 step 1): the
 * ones in force, read from the address, never a box still being typed in; without the page, since
 * a file holds every line.
 */
export const useAuditExportFilter = (today: string = getVnTodayIso()): IAuditLogQuery => {
  const [params] = useAuditLogParams();
  const filter = { ...toAuditLogQuery(toAuditLogFilter(params), today) };
  delete filter.page;
  delete filter.limit;
  return filter;
};
