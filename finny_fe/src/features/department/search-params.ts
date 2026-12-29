import { EDepartmentStatus } from '@finny/shared';
import { parseAsString, parseAsStringLiteral } from 'nuqs';

import { SELECTED_DEPARTMENT_PARAM } from './config';

/**
 * URL state of the department page: the selected row, which the buttons act on (UC 4.7), and the
 * search and the filter of the tree (Bảng 3.8); no status means all.
 */
export const departmentPageSearchParams = {
  [SELECTED_DEPARTMENT_PARAM]: parseAsString,
  q: parseAsString.withDefault(''),
  status: parseAsStringLiteral(Object.values(EDepartmentStatus)),
};
