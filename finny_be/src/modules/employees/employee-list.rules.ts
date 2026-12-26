import { IEmployeeListQuery } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { RESIGNED_PRIOR_LEAVER_WHERE } from './prior-leaver.rules';

type TEmployeeListFilters = Pick<
  IEmployeeListQuery,
  'status' | 'departmentId' | 'hasResignationDate' | 'isUnlinked' | 'isMissingCitizenId'
>;

/**
 * The records "Nhân viên" lists (Bảng 3.8): the working company, narrowed by each filter set.
 * `matchingIds` is what the search found, `null` when there is no search.
 */
export const composeEmployeeListWhere = (
  companyId: string,
  filters: TEmployeeListFilters,
  matchingIds: string[] | null,
): Prisma.EmployeeWhereInput => ({
  companyId,
  ...(filters.status ? { status: filters.status } : {}),
  ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
  ...(filters.hasResignationDate ? { resignationDate: { not: null } } : {}),
  ...(filters.isUnlinked ? { userId: null } : {}),
  ...(filters.isMissingCitizenId ? { citizenId: null, NOT: RESIGNED_PRIOR_LEAVER_WHERE } : {}),
  ...(matchingIds ? { id: { in: matchingIds } } : {}),
});
