import { APP_PATHS } from '@/constants';

/** Where the department page lives: under the system module, so the side menu marks that module. */
export const DEPARTMENTS_PATH = APP_PATHS.departments;

/** The search param that names the department selected on the tree. */
export const SELECTED_DEPARTMENT_PARAM = 'department';

/** The department page with `id` selected on the tree. */
export const getDepartmentPath = (id: string): string =>
  `${DEPARTMENTS_PATH}?${new URLSearchParams({ [SELECTED_DEPARTMENT_PARAM]: id }).toString()}`;
