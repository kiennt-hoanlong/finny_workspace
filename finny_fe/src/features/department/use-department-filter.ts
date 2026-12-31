import { useMemo } from 'react';

import { foldSearchText } from '@finny/shared';
import { useQueryStates } from 'nuqs';

import { departmentPageSearchParams } from './search-params';
import { filterDepartmentTree } from './tree-view';

import type { IDepartmentTreeRow } from '@finny/shared';

const { q: searchParam, status: statusParam } = departmentPageSearchParams;

export const useDepartmentFilter = () => useQueryStates({ q: searchParam, status: statusParam });

/** The tree under the search and the filter of the URL. */
export const useFilteredDepartments = (rows: readonly IDepartmentTreeRow[]) => {
  const [{ q, status }] = useDepartmentFilter();
  const filtered = useMemo(() => filterDepartmentTree(rows, { q, status }), [rows, q, status]);
  /** Changes with what is asked for: the branches then open, for what is found to show. */
  return { ...filtered, filterKey: `${status ?? ''} ${foldSearchText(q)}` };
};
