import { APP_PATHS } from '@/constants';

/** "Danh mục › Dự án" (FIN-02 UC 4.15). */
export const PROJECTS_PATH = APP_PATHS.projects;

/** The page of one project, with its sub items. */
export const composeProjectPath = (id: string): string =>
  `${PROJECTS_PATH}/${encodeURIComponent(id)}`;

/** FIN-02 mục 2.3 dòng 7: a long list shows 50 rows a page. */
export const PROJECT_PAGE_SIZE = 50;

/** "Tất cả" of the status and customer filters. */
export const ALL_CHOICE = 'all';

/** The search params of the list: the filters, the order, the page and the selected row. */
export const PROJECT_PARAMS = {
  search: 'q',
  status: 'status',
  customer: 'customer',
  sort: 'sort',
  direction: 'direction',
  page: 'page',
  selected: 'project',
} as const;

/** The columns a press on the header sorts by (2.3 dòng 7). */
export const PROJECT_SORT_KEYS = [
  'code',
  'name',
  'customer',
  'manager',
  'startDate',
  'endDate',
  'status',
] as const;

export type TProjectSortKey = (typeof PROJECT_SORT_KEYS)[number];

export const SORT_DIRECTIONS = ['asc', 'desc'] as const;

export type TSortDirection = (typeof SORT_DIRECTIONS)[number];
