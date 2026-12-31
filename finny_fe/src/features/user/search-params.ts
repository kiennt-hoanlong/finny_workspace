import {
  ECompanyRole,
  EUserAccountStatus,
  EUserListSortDirection,
  USER_LIST_PAGE_SIZE,
} from '@finny/shared';
import { parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

import type { IUserListQuery } from '@finny/shared';
import type { inferParserType } from 'nuqs';

/** How long the search box waits after the last keystroke before it searches. */
export const USER_SEARCH_DEBOUNCE_MS = 300;

/**
 * URL state of the user list (FIN-01 Bảng 3.8). A filter left out of the URL keeps everyone, and a
 * direction left out keeps the order the list opens in, A to Z.
 */
export const userListSearchParams = {
  q: parseAsString.withDefault(''),
  page: parseAsInteger.withDefault(1),
  departmentId: parseAsString,
  role: parseAsStringLiteral(Object.values(ECompanyRole)),
  status: parseAsStringLiteral(Object.values(EUserAccountStatus)),
  sortDirection: parseAsStringLiteral(Object.values(EUserListSortDirection)),
};

export type TUserListParams = inferParserType<typeof userListSearchParams>;

/** Whether the list the URL describes leaves anyone out. */
export const isUserListFiltered = ({ q, departmentId, role, status }: TUserListParams): boolean =>
  q.trim() !== '' || departmentId !== null || role !== null || status !== null;

/** What `GET /users` is asked for the list the URL describes. */
export const toUserListQuery = ({
  q,
  page,
  departmentId,
  role,
  status,
  sortDirection,
}: TUserListParams): IUserListQuery => ({
  page,
  limit: USER_LIST_PAGE_SIZE,
  q,
  departmentId: departmentId ?? undefined,
  role: role ?? undefined,
  status: status ?? undefined,
  sortDirection: sortDirection ?? undefined,
});
