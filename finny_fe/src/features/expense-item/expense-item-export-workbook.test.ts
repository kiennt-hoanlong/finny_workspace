import { EDocumentRequiredAt, EExpenseItemStatus, EExpenseNature } from '@finny/shared';
import { describe, expect, it } from 'vitest';

import { createI18n } from '@/i18n';

import {
  buildExpenseItemExportSheets,
  getExpenseItemExportFileName,
} from './expense-item-export-workbook';

import type { IExpenseItem } from '@finny/shared';

import type { IExpenseTreeRow } from './expense-item-view';

const t = createI18n('vi').getFixedT('vi', 'expenseItem');

const item = (overrides: Partial<IExpenseItem>): IExpenseItem => ({
  id: 'id',
  code: 'VP',
  name: 'Văn phòng',
  parentId: null,
  level: 1,
  nature: EExpenseNature.Admin,
  costElement: null,
  suggestedAccount: null,
  isDeductible: true,
  isSystem: false,
  legalBasis: null,
  deductionCondition: null,
  status: EExpenseItemStatus.Active,
  isUsed: false,
  missing: [],
  documents: [],
  updatedAt: '2027-01-05T02:00:00.000Z',
  ...overrides,
});

const ROWS: IExpenseTreeRow[] = [
  { item: item({}), isContext: false },
  {
    item: item({
      id: 'thue',
      code: 'VP-THUE',
      name: 'Thuê văn phòng',
      parentId: 'id',
      level: 2,
      suggestedAccount: { id: 'a', code: '6427', name: 'Chi phí dịch vụ mua ngoài' },
      legalBasis: 'Luật Thuế thu nhập doanh nghiệp',
      deductionCondition: 'Có hợp đồng thuê',
      documents: [
        {
          name: 'Hợp đồng thuê',
          isRequired: true,
          sortOrder: 1,
          requiredAt: EDocumentRequiredAt.OnSubmit,
        },
        { name: 'Biên bản', isRequired: false, sortOrder: 2, requiredAt: null },
        {
          name: 'Hóa đơn',
          isRequired: true,
          sortOrder: 3,
          requiredAt: EDocumentRequiredAt.OnPosting,
        },
      ],
    }),
    isContext: false,
  },
];

describe('buildExpenseItemExportSheets (4.8 bước 1, Xuất ra Excel)', () => {
  const [sheet] = buildExpenseItemExportSheets(ROWS, t);
  const data = sheet?.data ?? [];

  it('H19 writes a header and one row per item of the tree, in its order', () => {
    expect(data).toHaveLength(3);
  });

  it('H19 adds the legal basis, the deduction condition and the required documents', () => {
    const cells = (data[2] ?? []).map((cell) =>
      cell !== null && typeof cell === 'object' && 'value' in cell ? cell.value : cell,
    );
    expect(cells).toEqual(
      expect.arrayContaining([
        'VP-THUE',
        'Thuê văn phòng',
        'VP',
        '6427',
        'Luật Thuế thu nhập doanh nghiệp',
        'Có hợp đồng thuê',
        'Hợp đồng thuê, Hóa đơn',
        'Đang dùng',
      ]),
    );
  });

  it('names the file after the day', () => {
    expect(getExpenseItemExportFileName('2027-01-05', t)).toBe('hang-muc-chi-phi-2027-01-05.xlsx');
  });
});
