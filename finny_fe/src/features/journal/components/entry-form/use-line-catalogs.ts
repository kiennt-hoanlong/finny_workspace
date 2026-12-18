import { useMemo } from 'react';

import { EDepartmentStatus } from '@finny/shared';

import { useDepartmentTreeQuery } from '@/features/department';

import type { IAccountingLookups, ICodedRef } from '@finny/shared';

import type { ILookupOption } from '@mindra-ui';

/** The short lists the cells of a row choose from. */
export interface ILineCatalogs {
  departments: ILookupOption[];
  expenseItems: ILookupOption[];
  fundSources: ILookupOption[];
}

const toOption = ({ id, code, name }: ICodedRef): ILookupOption => ({ value: id, code, name });

/**
 * Departments in use (FIN-01), expense items, and the fund sources that hold the currency of the
 * entry. A reader who may not see the departments gets an empty list of them.
 */
export const useLineCatalogs = (
  lookups: IAccountingLookups,
  currencyCode: string,
): ILineCatalogs => {
  const { data: tree } = useDepartmentTreeQuery();
  return useMemo(
    () => ({
      departments: (tree?.rows ?? [])
        .filter(({ status }) => status === EDepartmentStatus.Active)
        .map(toOption),
      expenseItems: lookups.expenseItems.map(toOption),
      fundSources: lookups.cashSources
        .filter((source) => source.currencyCode === currencyCode)
        .map(toOption),
    }),
    [tree, lookups, currencyCode],
  );
};
