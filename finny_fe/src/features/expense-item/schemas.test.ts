import { ECostElement, EDocumentRequiredAt, EExpenseNature } from '@finny/shared';
import { describe, expect, it } from 'vitest';

import { EMPTY_EXPENSE_FORM, makeExpenseItemFormSchema } from './schemas';

import type { IExpenseItemFormValues } from './schemas';

const expenseItemFormSchema = makeExpenseItemFormSchema(null);

const values = (overrides: Partial<IExpenseItemFormValues> = {}): IExpenseItemFormValues => ({
  ...EMPTY_EXPENSE_FORM,
  code: 'VP-THUE',
  name: 'Thuê văn phòng',
  parentId: 'b6f1c2a4-1111-4aaa-8bbb-000000000001',
  nature: EExpenseNature.Admin,
  ...overrides,
});

const firstMessage = (input: IExpenseItemFormValues) => {
  const result = expenseItemFormSchema.safeParse(input);
  return result.success ? null : result.error.issues[0]?.message;
};

describe('makeExpenseItemFormSchema (Bảng 4.8a, 4.8b)', () => {
  it('H03 turns the form into the input the API takes', () => {
    expect(
      expenseItemFormSchema.parse(
        values({
          suggestedAccountId: '',
          legalBasis: ' Luật ',
          documents: [
            {
              name: 'Hợp đồng',
              isRequired: true,
              sortOrder: 1,
              requiredAt: EDocumentRequiredAt.OnSubmit,
            },
            {
              name: 'Biên bản',
              isRequired: false,
              sortOrder: 5,
              requiredAt: EDocumentRequiredAt.OnPosting,
            },
          ],
        }),
      ),
    ).toMatchObject({
      parentId: 'b6f1c2a4-1111-4aaa-8bbb-000000000001',
      suggestedAccountId: null,
      costElement: null,
      legalBasis: 'Luật',
      deductionCondition: null,
      documents: [
        { name: 'Hợp đồng', isRequired: true, sortOrder: 1, requiredAt: 'ON_SUBMIT' },
        { name: 'Biên bản', isRequired: false, sortOrder: 5, requiredAt: null },
      ],
    });
  });

  it('H02 sends no parent for a group', () => {
    expect(expenseItemFormSchema.parse(values({ parentId: '' })).parentId).toBeNull();
  });

  it('R01 5a asks for the code', () => {
    expect(firstMessage(values({ code: '' }))).toBe('error.codeRequired');
  });

  it('R03 5a asks for the name', () => {
    expect(firstMessage(values({ name: '   ' }))).toBe('error.nameRequired');
  });

  it('R05 refuses a code outside the catalogue rule', () => {
    expect(firstMessage(values({ code: 'VP THUE#' }))).toBe('error.codeChars');
  });

  it('E01 takes a code of 30 characters', () => {
    expect(firstMessage(values({ code: 'A'.repeat(30) }))).toBeNull();
  });

  it('R07 refuses a code of 31 characters', () => {
    expect(firstMessage(values({ code: 'A'.repeat(31) }))).toBe('error.codeTooLong');
  });

  it('R08 refuses a name of 256 characters', () => {
    expect(firstMessage(values({ name: 'a'.repeat(256) }))).toBe('error.nameTooLong');
  });

  it('R16 5d asks for the cost element of a direct service item', () => {
    expect(firstMessage(values({ nature: EExpenseNature.DirectService }))).toBe(
      'error.costElementRequired',
    );
  });

  it('H04 keeps the cost element of a direct service item', () => {
    expect(
      expenseItemFormSchema.parse(
        values({ nature: EExpenseNature.DirectService, costElement: ECostElement.Overhead }),
      ).costElement,
    ).toBe(ECostElement.Overhead);
  });

  it('R21 5a asks for the name of a document', () => {
    expect(
      firstMessage(
        values({
          documents: [
            { name: ' ', isRequired: true, sortOrder: 1, requiredAt: EDocumentRequiredAt.OnSubmit },
          ],
        }),
      ),
    ).toBe('error.documentNameRequired');
  });

  it('R22 5f refuses two documents of the same name', () => {
    expect(
      firstMessage(
        values({
          documents: [
            {
              name: 'Hóa đơn',
              isRequired: true,
              sortOrder: 1,
              requiredAt: EDocumentRequiredAt.OnSubmit,
            },
            {
              name: 'hóa  đơn',
              isRequired: false,
              sortOrder: 1,
              requiredAt: EDocumentRequiredAt.OnSubmit,
            },
          ],
        }),
      ),
    ).toBe('error.EXPENSE_ITEM_DOCUMENT_NAME_TAKEN');
  });

  it('R59 5d asks for the cost element of a direct service group', () => {
    expect(firstMessage(values({ parentId: '', nature: EExpenseNature.DirectService }))).toBe(
      'error.costElementRequired',
    );
  });

  it('H17 the group CP is saved without a cost element (QT-39 b)', () => {
    const schema = makeExpenseItemFormSchema({ code: 'CP', isSystem: true });

    expect(
      schema.parse(
        values({
          code: 'CP',
          parentId: '',
          nature: EExpenseNature.DirectService,
          costElement: ECostElement.Overhead,
        }),
      ).costElement,
    ).toBeNull();
  });

  it('Bảng 4.8b dòng 3 asks for the display order of a document', () => {
    expect(
      firstMessage(
        values({
          documents: [
            {
              name: 'Hóa đơn',
              isRequired: true,
              sortOrder: null,
              requiredAt: EDocumentRequiredAt.OnSubmit,
            },
          ],
        }),
      ),
    ).toBe('error.sortOrderRequired');
  });
});
