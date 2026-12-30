import type { ILineExpenseItem, ILineProjectSubItem } from './ledger-catalog.service';

/** What a line says its cost is. */
export interface ICostLine {
  expenseItemId: string | null;
  projectItemId: string | null;
}

/** By id, of the lines at hand. */
export interface ICostCatalogues {
  expenseItems: ReadonlyMap<string, Pick<ILineExpenseItem, 'isDeductible' | 'isProjectCost'>>;
  projectSubItems: ReadonlyMap<string, Pick<ILineProjectSubItem, 'isDeductible'>>;
}

/**
 * Whether the cost of a line is deductible, which it keeps from its posting on (QT-13, FIN-02 "Dấu
 * được trừ"). Its expense item says it; of "Chi phí cho dự án" the cost type of its sub-item does,
 * and nothing without one (UC 4.2, field 8). `null` for a line that is no cost.
 */
export const findDeductible = (
  { expenseItemId, projectItemId }: ICostLine,
  { expenseItems, projectSubItems }: ICostCatalogues,
): boolean | null => {
  const item = expenseItemId === null ? undefined : expenseItems.get(expenseItemId);
  if (item === undefined) {
    return null;
  }
  if (!item.isProjectCost) {
    return item.isDeductible;
  }
  return (
    (projectItemId === null ? undefined : projectSubItems.get(projectItemId))?.isDeductible ?? null
  );
};
