import { parseAsString } from 'nuqs';

import { SELECTED_DEPARTMENT_PARAM } from './config';

/** URL state of the department page: the selected row, which the buttons act on (UC 4.7). */
export const departmentPageSearchParams = {
  [SELECTED_DEPARTMENT_PARAM]: parseAsString,
};
