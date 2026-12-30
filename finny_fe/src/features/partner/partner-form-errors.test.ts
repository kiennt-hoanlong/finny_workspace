import { EPartnerKind, EPartnerSource, PARTNER_CODE_MAX_LENGTH } from '@finny/shared';

import { CODE_TAKEN, findMessageField, getCodeToCheck, keepFirstStep } from './partner-form-errors';
import { editPartnerFormSchema, partnerFormSchema } from './schemas';

import type { FieldErrors } from 'react-hook-form';

import type { TPartnerFormField } from './partner-form-errors';
import type { TPartnerFormValues } from './schemas';

/** A supplier the schema accepts. */
const VALUES: TPartnerFormValues = {
  code: 'NCC0001',
  name: 'Công ty TNHH Giấy An Phát',
  shortName: '',
  kind: EPartnerKind.Organization,
  isCustomer: false,
  isSupplier: true,
  isForeign: false,
  taxCode: '0101234567',
  identityNo: '',
  isInternal: false,
  internalCompanyId: '',
  savedInternalCompany: null,
  address: '',
  phone: '',
  email: '',
  contactName: '',
  receivableCreditDays: '',
  payableCreditDays: '',
  groups: [],
  note: '',
  reason: '',
};

const TOO_LONG_CODE = 'N'.repeat(PARTNER_CODE_MAX_LENGTH + 1);

/** The errors the schema gives the form: the first message of each box. */
const check = (
  values: Partial<TPartnerFormValues>,
  schema: typeof partnerFormSchema = partnerFormSchema,
): FieldErrors<TPartnerFormValues> => {
  const issues = schema.safeParse({ ...VALUES, ...values }).error?.issues ?? [];
  return Object.fromEntries(
    issues
      .toReversed()
      .map(({ path, message }) => [path.join('.'), { type: 'custom', message }] as const),
  );
};

/** Every box an individual abroad of the group can have wrong once 5a and 5b pass. */
const WRONG_FORMS: Partial<TPartnerFormValues> = {
  kind: EPartnerKind.Individual,
  taxCode: '12',
  identityNo: 'B-1',
  email: 'ketoan.congty',
  receivableCreditDays: '7.5',
  payableCreditDays: '1000',
};

describe('keepFirstStep', () => {
  // The messages are those of the schema: one it renames would fall into another step here.
  it.each<[string, Partial<TPartnerFormValues>, TPartnerFormField[]]>([
    [
      '5a, the required boxes left empty',
      {
        ...WRONG_FORMS,
        kind: EPartnerKind.Organization,
        code: TOO_LONG_CODE,
        name: '',
        taxCode: '',
        isInternal: true,
        isSupplier: false,
      },
      ['internalCompanyId', 'name', 'taxCode'],
    ],
    [
      '5b, no role picked',
      { ...WRONG_FORMS, code: TOO_LONG_CODE, isSupplier: false },
      ['isCustomer'],
    ],
    ['5c, a code too long', { ...WRONG_FORMS, code: TOO_LONG_CODE }, ['code']],
    [
      '5d, the values in the wrong form',
      { ...WRONG_FORMS, code: '-ncc' },
      ['code', 'email', 'identityNo', 'payableCreditDays', 'receivableCreditDays', 'taxCode'],
    ],
  ])('stops at %s', (_step, values, fields) => {
    const errors = check(values);
    const kept = keepFirstStep(errors);

    expect(Object.keys(kept).toSorted()).toEqual(fields);
    fields.forEach((field) => {
      expect(kept[field]).toBe(errors[field]);
    });
  });

  it('tells of a taken code (5c) before the values in the wrong form (5d)', () => {
    const taken = { type: 'server', message: CODE_TAKEN };

    expect(keepFirstStep({ ...check(WRONG_FORMS), code: taken })).toEqual({ code: taken });
  });

  it('asks for the reason of an edit once every value is in its form (S3a after 5d)', () => {
    const inBooks = editPartnerFormSchema(
      {
        name: VALUES.name,
        source: EPartnerSource.Manual,
        kind: EPartnerKind.Organization,
        isForeign: false,
        taxCode: '0101234567',
        identityNo: null,
      },
      true,
    );
    const wrong = check({ isForeign: true, email: 'ketoan.congty' }, inBooks);
    const right = check({ isForeign: true }, inBooks);

    expect(Object.keys(wrong).toSorted()).toEqual(['email', 'reason']);
    expect(Object.keys(keepFirstStep(wrong))).toEqual(['email']);
    expect(Object.keys(keepFirstStep(right))).toEqual(['reason']);
  });
});

/** The boxes from the first row of table 4.2 to the last. */
const TABLE_ORDER: TPartnerFormField[] = [
  'code',
  'name',
  'shortName',
  'kind',
  'isForeign',
  'taxCode',
  'isCustomer',
  'isSupplier',
  'isInternal',
  'internalCompanyId',
  'address',
  'email',
  'phone',
  'contactName',
  'receivableCreditDays',
  'payableCreditDays',
  'identityNo',
  'reason',
];

describe('findMessageField', () => {
  it('names the first wrong box of table 4.2, whatever the order of the errors', () => {
    const wrong = { type: 'custom', message: 'common:validation.tooLong' };
    // Every box wrong, then all but the first, down to the last box alone.
    const named = TABLE_ORDER.map((_, first) =>
      findMessageField(
        Object.fromEntries(
          TABLE_ORDER.slice(first)
            .toReversed()
            .map((field) => [field, wrong]),
        ),
      ),
    );

    expect(named).toEqual(TABLE_ORDER);
  });

  it('names a box of an earlier step first, though it comes later in table 4.2', () => {
    // A box changed after "Lưu" is checked alone, so errors of two steps can stand together.
    const errors = {
      code: { type: 'custom', message: 'partner:form.error.codeFormat' },
      taxCode: { type: 'custom', message: 'partner:form.error.taxCodeRequired' },
    };

    expect(findMessageField(errors)).toBe('taxCode');
  });

  it('names no box when none is wrong', () => {
    expect(findMessageField({})).toBeUndefined();
  });
});

describe('getCodeToCheck', () => {
  it('gives the code in its stored form, a value in the wrong form elsewhere or not', () => {
    expect(getCodeToCheck({ ...VALUES, code: ' ncc0001 ' })).toBe('NCC0001');
    expect(getCodeToCheck({ ...VALUES, ...WRONG_FORMS, code: 'ncc0001' })).toBe('NCC0001');
  });

  it.each<[string, Partial<TPartnerFormValues>]>([
    ['no code is typed', { code: '  ' }],
    ['the code is too long', { code: TOO_LONG_CODE }],
    ['the code is in the wrong form', { code: '-ncc' }],
    ['a required box is empty (5a)', { name: '' }],
    ['no role is picked (5b)', { isSupplier: false }],
  ])('asks about none when %s', (_reason, values) => {
    expect(getCodeToCheck({ ...VALUES, ...values })).toBeNull();
  });
});
