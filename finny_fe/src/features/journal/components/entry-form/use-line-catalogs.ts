import { useMemo } from 'react';

import { EDepartmentStatus } from '@finny/shared';

import { useDepartmentTreeQuery } from '@/features/department';

import { getCostItem } from './line-usage';

import type { IAccountingLookups, ICodedRef } from '@finny/shared';

import type { ILookupOption } from '@mindra-ui';

import type { TEntrySideFormValues } from '../../form-schemas';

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
  /**
   * "Không được trừ khi tính thuế" (field 8). Of "Chi phí cho dự án" the sub-item says it, and
   * nothing does before one is chosen. A line saved with the item says what it was saved with, as
   * the page of its entry does: FIN-02 may have changed the item since the entry was posted.
   */
  isNotDeductible: (
    line: Pick<TEntrySideFormValues, 'expenseItem' | 'projectItem' | 'saved'>,
  ) => boolean;
}

const toOption = ({ id, code, name }: ICodedRef): ILookupOption => ({ value: id, code, name });

/** The ids of the expense items, and of the sub-items of projects, whose cost is not deductible. */
const listNotDeductible = ({
  expenseItems,
  projects,
}: Pick<IAccountingLookups, 'expenseItems' | 'projects'>): ReadonlySet<string> =>
  new Set(
    [...expenseItems, ...projects.flatMap(({ subItems }) => subItems)]
      .filter(({ isDeductible }) => !isDeductible)
      .map(({ id }) => id),
  );

/**
 * Departments in use (FIN-01), expense items, projects of a customer, and the fund sources that hold
 * the currency of the entry. A reader who may not see the departments gets an empty list of them.
 */
export const useLineCatalogs = (
  lookups: IAccountingLookups,
  currencyCode: string,
): ILineCatalogs => {
  const { data: tree } = useDepartmentTreeQuery();
  return useMemo(() => {
    const notDeductible = listNotDeductible(lookups);
    return {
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
      isNotDeductible: ({ saved, ...line }) => {
        const item = getCostItem(line);
        if (item === null) return false;
        return item.id === saved?.costItemId
          ? saved.isDeductible === false
          : notDeductible.has(item.id);
      },
    };
  }, [tree, lookups, currencyCode]);
};
