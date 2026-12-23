import { EMisaAccountFilter } from '@finny/shared';

import { APP_PATHS } from '@/constants';

/** "Danh mục › Bảng tra tài khoản MISA cũ" (FIN-02 UC 4.6). */
export const MISA_ACCOUNTS_PATH = APP_PATHS.misaAccounts;

/** The search params of the list: the search, the filter, the order, the page, the row selected. */
export const MISA_ACCOUNT_PARAMS = {
  search: 'q',
  show: 'show',
  sort: 'sort',
  direction: 'direction',
  page: 'page',
  selected: 'row',
} as const;

/** The columns of Bảng 4.6; a press on the header sorts by it (2.3 dòng 7). */
export const MISA_ACCOUNT_COLUMNS = [
  'code',
  'name',
  'finnyCode',
  'finnyName',
  'editedBy',
  'editedAt',
] as const;

export type TMisaAccountColumn = (typeof MISA_ACCOUNT_COLUMNS)[number];

export const SORT_DIRECTIONS = ['asc', 'desc'] as const;

export type TSortDirection = (typeof SORT_DIRECTIONS)[number];

/** "Tất cả", "Chưa có tài khoản Finny", "Đã sửa" (bước 2). */
export const MISA_ACCOUNT_FILTERS = Object.values(EMisaAccountFilter);
