import { findDeductible, ICostCatalogues } from './journal-deductible.rules';

const catalogues: ICostCatalogues = {
  expenseItems: new Map([
    ['rent', { isDeductible: true, isProjectCost: false }],
    ['fine', { isDeductible: false, isProjectCost: false }],
    ['project', { isDeductible: true, isProjectCost: true }],
  ]),
  projectSubItems: new Map([
    ['design', { isDeductible: true }],
    ['gifts', { isDeductible: false }],
  ]),
};

describe('findDeductible (UC 4.2, field 8)', () => {
  it.each([
    ['its expense item', 'rent', null, true],
    ['its expense item', 'fine', null, false],
    ['the cost type of its sub-item', 'project', 'design', true],
    ['the cost type of its sub-item', 'project', 'gifts', false],
    ['nothing before a sub-item is chosen', 'project', null, null],
    ['nothing without an expense item', null, null, null],
  ])('goes by %s: %s, %s', (_what, expenseItemId, projectItemId, expected) => {
    expect(findDeductible({ expenseItemId, projectItemId }, catalogues)).toBe(expected);
  });
});
