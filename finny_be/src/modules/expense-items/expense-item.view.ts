import { IExpenseItem } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { findMissing, IExpenseItemFacts } from './expense-item.rules';

const PARENT_SELECT = { code: true, level: true, status: true } satisfies Prisma.ExpenseItemSelect;

/** The columns of an item, its documents, its parent, and what points to it. */
export const EXPENSE_ITEM_SELECT = {
  id: true,
  code: true,
  name: true,
  parentId: true,
  level: true,
  nature: true,
  costElement: true,
  isDeductible: true,
  isSystem: true,
  legalBasis: true,
  deductionCondition: true,
  status: true,
  updatedAt: true,
  suggestedAccount: { select: { id: true, code: true, name: true } },
  parent: { select: PARENT_SELECT },
  documents: {
    select: { name: true, isRequired: true, sortOrder: true, requiredAt: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  },
  _count: {
    select: {
      journalEntryLines: true,
      misaVersionLines: true,
      sampleEntries: true,
      misaMappingRules: true,
      postingSuggestionStats: true,
      projectSubItems: true,
    },
  },
} satisfies Prisma.ExpenseItemSelect;

export type TExpenseItemRow = Prisma.ExpenseItemGetPayload<{ select: typeof EXPENSE_ITEM_SELECT }>;

/** QT-02 a: a journal line, in either version of the books, or another catalogue points to it. */
const isUsedRow = ({ _count }: TExpenseItemRow): boolean =>
  Object.values(_count).some((count) => count > 0);

export const toFacts = (row: TExpenseItemRow): IExpenseItemFacts => ({
  code: row.code,
  name: row.name,
  level: row.level,
  status: row.status,
  isSystem: row.isSystem,
  isUsed: isUsedRow(row),
  isDeductible: row.isDeductible,
  legalBasis: row.legalBasis,
  deductionCondition: row.deductionCondition,
  documents: row.documents,
  parent: row.parent,
});

export const toExpenseItemView = (row: TExpenseItemRow): IExpenseItem => ({
  id: row.id,
  code: row.code,
  name: row.name,
  parentId: row.parentId,
  level: row.level,
  nature: row.nature,
  costElement: row.costElement,
  suggestedAccount: row.suggestedAccount,
  isDeductible: row.isDeductible,
  isSystem: row.isSystem,
  legalBasis: row.legalBasis,
  deductionCondition: row.deductionCondition,
  status: row.status,
  isUsed: isUsedRow(row),
  missing: findMissing(toFacts(row)),
  documents: row.documents,
  updatedAt: row.updatedAt.toISOString(),
});
