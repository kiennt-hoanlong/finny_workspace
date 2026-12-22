import { EDocumentRequiredAt, EExpenseItemStatus, EExpenseNature } from '@finny/shared';

import type { IExpenseItem } from '@finny/shared';

/** An expense item for tests: VP-THUE under VP, active, with all three conditions. */
export const makeExpenseItem = (overrides: Partial<IExpenseItem> = {}): IExpenseItem => ({
  id: 'b6f1c2a4-1111-4aaa-8bbb-000000000002',
  code: 'VP-THUE',
  name: 'Thuê văn phòng',
  parentId: 'b6f1c2a4-1111-4aaa-8bbb-000000000001',
  level: 2,
  nature: EExpenseNature.Admin,
  costElement: null,
  suggestedAccount: { id: 'acc-6427', code: '6427', name: 'Chi phí dịch vụ mua ngoài' },
  isDeductible: true,
  isSystem: false,
  legalBasis: 'Luật Thuế thu nhập doanh nghiệp',
  deductionCondition: 'Có hợp đồng thuê, hóa đơn',
  status: EExpenseItemStatus.Active,
  isUsed: false,
  missing: [],
  documents: [
    {
      name: 'Hợp đồng thuê',
      isRequired: true,
      sortOrder: 1,
      requiredAt: EDocumentRequiredAt.OnSubmit,
    },
  ],
  updatedAt: '2027-01-05T02:00:00.000Z',
  ...overrides,
});

/** Group VP "Văn phòng", active. */
export const makeExpenseGroup = (overrides: Partial<IExpenseItem> = {}): IExpenseItem =>
  makeExpenseItem({
    id: 'b6f1c2a4-1111-4aaa-8bbb-000000000001',
    code: 'VP',
    name: 'Văn phòng',
    parentId: null,
    level: 1,
    suggestedAccount: null,
    legalBasis: null,
    deductionCondition: null,
    documents: [],
    ...overrides,
  });
