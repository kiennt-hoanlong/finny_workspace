import { useMemo } from 'react';

import { EDepartmentStatus } from '@finny/shared';

import { useDepartmentTreeQuery } from '@/features/department';

import type { IAccountingLookups, ICodedRef } from '@finny/shared';

import type { ILookupOption } from '@mindra-ui';

/** A project of the lists, with the sub-items a line may name beside it. */
export interface IProjectOption extends ILookupOption {
  subItems: ILookupOption[];
}

/** The short lists the cells of a row choose from. */
export interface ILineCatalogs {
  departments: ILookupOption[];
  expenseItems: ILookupOption[];
  projects: IProjectOption[];
  /** Those of the account of the line or of one above it (field 9). */
  getFundSources: (accountCode: string) => ILookupOption[];
}

const toOption = ({ id, code, name }: ICodedRef): ILookupOption => ({ value: id, code, name });

/**
 * Departments in use (FIN-01), expense items, projects of a customer, and the fund sources that hold
 * the currency of the entry. A reader who may not see the departments gets an empty list of them.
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
      projects: lookups.projects.map((project) => ({
        ...toOption(project),
        subItems: project.subItems.map(toOption),
      })),
      // The number of an account starts with the numbers of those above it (FIN-02 UC 4.2).
      getFundSources: (accountCode) =>
        lookups.cashSources
          .filter((source) => source.currencyCode === currencyCode)
          .filter(({ account }) => accountCode.startsWith(account.code))
          .map(toOption),
    }),
    [tree, lookups, currencyCode],
  );
};
