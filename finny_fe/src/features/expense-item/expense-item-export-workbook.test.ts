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

const getText = (cell: unknown): unknown =>
  cell !== null && typeof cell === 'object' && 'value' in cell ? cell.value : cell;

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
    const cells = (data[2] ?? []).map(getText);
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

  /** The code, name, group, legal basis, deduction condition and required documents of the item. */
  const writeTyped = (group: Partial<IExpenseItem>, child: Partial<IExpenseItem>): unknown[] => {
    const [typed] = buildExpenseItemExportSheets(
      [
        { item: item(group), isContext: false },
        { item: item({ id: 'thue', parentId: 'id', level: 2, ...child }), isContext: false },
      ],
      t,
    );
    const cells = (typed?.data[2] ?? []).map(getText);
    return [0, 1, 2, 8, 9, 10].map((index) => cells[index]);
  };
  const required = (name: string, sortOrder: number) => ({
    name,
    isRequired: true,
    sortOrder,
    requiredAt: null,
  });

  it('US-20 H01 a typed text that starts like a formula gets an apostrophe (QT-89 p)', () => {
    expect(
      writeTyped(
        {},
        {
          code: 'VP-THUE',
          name: '+84 thuê',
          legalBasis: '@luat',
          deductionCondition: '-5%',
          documents: [required('=HD', 1)],
        },
      ),
    ).toEqual(['VP-THUE', "'+84 thuê", 'VP', "'@luat", "'-5%", "'=HD"]);
  });

  it('US-20 E02 so do the codes; a sign inside the cell is left as it is', () => {
    expect(
      writeTyped(
        { code: '-N' },
        { code: '-A1', documents: [required('Hợp đồng', 1), required('=HD', 2)] },
      ),
    ).toEqual(["'-A1", 'Văn phòng', "'-N", undefined, undefined, 'Hợp đồng, =HD']);
  });

  it('names the file after the day', () => {
    expect(getExpenseItemExportFileName('2027-01-05', t)).toBe('hang-muc-chi-phi-2027-01-05.xlsx');
  });
});
