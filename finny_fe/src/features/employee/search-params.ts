import { ADMIN_LIST_PAGE_SIZE, EEmployeeStatus } from '@finny/shared';
import { parseAsBoolean, parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

import type { IEmployeeListQuery } from '@finny/shared';
import type { inferParserType } from 'nuqs';

/** How long the search box waits after the last keystroke before it searches. */
export const EMPLOYEE_SEARCH_DEBOUNCE_MS = 300;

/**
 * URL state of the list (Bảng 3.8). The status starts at "Đang làm việc", as Figma 739:101223
 * draws it; `ALL` keeps every record.
 */
export const EMPLOYEE_STATUS_ALL = 'ALL';

export const employeeListSearchParams = {
  q: parseAsString.withDefault(''),
  page: parseAsInteger.withDefault(1),
  departmentId: parseAsString,
  status: parseAsStringLiteral([
    ...Object.values(EEmployeeStatus),
    EMPLOYEE_STATUS_ALL,
  ]).withDefault(EEmployeeStatus.Active),
  hasResignationDate: parseAsBoolean.withDefault(false),
  isUnlinked: parseAsBoolean.withDefault(false),
  isMissingCitizenId: parseAsBoolean.withDefault(false),
};

/** The three yes-or-no filters of Bảng 3.8, in the order the toolbar shows them. */
export const EMPLOYEE_FLAG_FILTERS = [
  'hasResignationDate',
  'isUnlinked',
  'isMissingCitizenId',
] as const;

export type TEmployeeFlagFilter = (typeof EMPLOYEE_FLAG_FILTERS)[number];

export type TEmployeeListParams = inferParserType<typeof employeeListSearchParams>;

/** Whether the list the URL describes was narrowed: the status it opens with is no filter. */
export const isEmployeeListFiltered = ({
  q,
  departmentId,
  status,
  hasResignationDate,
  isUnlinked,
  isMissingCitizenId,
}: TEmployeeListParams): boolean =>
  q.trim() !== '' ||
  departmentId !== null ||
  (status !== EEmployeeStatus.Active && status !== EMPLOYEE_STATUS_ALL) ||
  hasResignationDate ||
  isUnlinked ||
  isMissingCitizenId;

/** What `GET /employees` is asked for the list the URL describes. */
export const toEmployeeListQuery = ({
  q,
  page,
  departmentId,
  status,
  hasResignationDate,
  isUnlinked,
  isMissingCitizenId,
}: TEmployeeListParams): IEmployeeListQuery => ({
  page,
  limit: ADMIN_LIST_PAGE_SIZE,
  q,
  departmentId: departmentId ?? undefined,
  status: status === EMPLOYEE_STATUS_ALL ? undefined : status,
  hasResignationDate: hasResignationDate || undefined,
  isUnlinked: isUnlinked || undefined,
  isMissingCitizenId: isMissingCitizenId || undefined,
});
