import { makeProject, makeProjectDetail } from '@/test-utils';

import {
  EMPTY_PROJECT_FORM,
  projectDetailSchema,
  projectFormSchema,
  projectListSchema,
  subItemFormSchema,
} from './schemas';

const messagesOf = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map(({ message }) => message) ?? [];

describe('response schemas', () => {
  it('reads the list and the page of a project', () => {
    expect(projectListSchema.parse([makeProject()])).toHaveLength(1);
    expect(projectDetailSchema.parse(makeProjectDetail()).subItems).toHaveLength(1);
  });
});

describe('projectFormSchema (Bảng 4.15, 3b, 3c)', () => {
  it('sends the project with empty choices as null', () => {
    expect(
      projectFormSchema.parse({ ...EMPTY_PROJECT_FORM, code: ' DA-2027-05 ', name: 'Kho' }),
    ).toEqual({
      code: 'DA-2027-05',
      name: 'Kho',
      customerPartnerId: null,
      managerUserId: null,
      startDate: null,
      endDate: null,
    });
  });

  it('names what is missing (3c)', () => {
    expect(messagesOf(projectFormSchema.safeParse(EMPTY_PROJECT_FORM))).toEqual([
      'error.codeRequired',
      'error.nameRequired',
    ]);
  });

  it('refuses a code outside the rule (2.3 dòng 15)', () => {
    const result = projectFormSchema.safeParse({
      ...EMPTY_PROJECT_FORM,
      code: 'DA 2027/01',
      name: 'Kho',
    });
    expect(messagesOf(result)).toEqual(['error.codeChars']);
  });

  it('refuses an end before the start, takes the same day (3b, E07)', () => {
    const base = { ...EMPTY_PROJECT_FORM, code: 'DA', name: 'Kho', startDate: '2027-01-05' };
    expect(messagesOf(projectFormSchema.safeParse({ ...base, endDate: '2027-01-04' }))).toEqual([
      'error.PROJECT_END_BEFORE_START',
    ]);
    expect(projectFormSchema.safeParse({ ...base, endDate: '2027-01-05' }).success).toBe(true);
  });
});

describe('projectFormSchema, days that do not exist (US-18)', () => {
  const base = { ...EMPTY_PROJECT_FORM, code: 'DA', name: 'Kho' };

  it('tells each of them, with whatever else is wrong, and does not compare them (R07, E10)', () => {
    expect(
      messagesOf(
        projectFormSchema.safeParse({
          ...EMPTY_PROJECT_FORM,
          name: 'Kho',
          startDate: '31/06/2027',
          endDate: '01/0',
        }),
      ),
    ).toEqual([
      'error.codeRequired',
      'common:validation.dateInvalid',
      'common:validation.dateInvalid',
    ]);
    expect(
      messagesOf(
        projectFormSchema.safeParse({ ...base, startDate: '31/06/2027', endDate: '2027-01-01' }),
      ),
    ).toEqual(['common:validation.dateInvalid']);
  });
});

describe('subItemFormSchema (Bảng 4.15b, 1e)', () => {
  it('asks for the code, the name and the cost type', () => {
    expect(
      messagesOf(subItemFormSchema.safeParse({ code: '', name: ' ', costTypeId: '' })),
    ).toEqual([
      'error.subItemCodeRequired',
      'error.subItemNameRequired',
      'error.PROJECT_SUB_ITEM_COST_TYPE_REQUIRED',
    ]);
  });

  it('refuses a code outside the rule', () => {
    expect(
      messagesOf(subItemFormSchema.safeParse({ code: 'G D', name: 'A', costTypeId: 'e' })),
    ).toEqual(['error.subItemCodeChars']);
  });
});
