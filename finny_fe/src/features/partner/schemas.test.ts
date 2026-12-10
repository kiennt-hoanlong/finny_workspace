import {
  EPartnerKind,
  PARTNER_CONTACT_NAME_MAX_LENGTH,
  PARTNER_SHORT_NAME_MAX_LENGTH,
} from '@finny/shared';

import { partnerFormSchema } from './schemas';

import type { TPartnerFormValues } from './schemas';

const VALUES: TPartnerFormValues = {
  code: 'NCC0001',
  name: 'Công ty TNHH Giấy An Phát',
  shortName: '',
  kind: EPartnerKind.Organization,
  isCustomer: false,
  isSupplier: true,
  taxCode: '0101234567',
  address: '',
  phone: '',
  email: '',
  contactName: '',
  receivableCreditDays: '',
  payableCreditDays: '',
};

/** The first message of each field, as the form shows them. */
const getMessages = (values: TPartnerFormValues): Record<string, string> => {
  const result = partnerFormSchema.safeParse(values);
  const issues = result.success ? [] : result.error.issues;
  return Object.fromEntries(
    issues.toReversed().map((issue) => [issue.path.join('.'), issue.message]),
  );
};

describe('partnerFormSchema', () => {
  it('produces the body of a create request: codes in stored form, an empty box as null', () => {
    const input = partnerFormSchema.parse({
      ...VALUES,
      code: ' ncc0001 ',
      name: '  Công ty TNHH Giấy An Phát ',
      shortName: ' Giấy An Phát ',
      taxCode: ' 0101234567-a ',
      address: '  12 Láng Hạ ',
      email: ' ketoan@anphat.vn ',
      payableCreditDays: ' 30 ',
    });

    expect(input).toEqual({
      code: 'NCC0001',
      name: 'Công ty TNHH Giấy An Phát',
      shortName: 'Giấy An Phát',
      kind: EPartnerKind.Organization,
      isCustomer: false,
      isSupplier: true,
      taxCode: '0101234567-A',
      address: '12 Láng Hạ',
      phone: null,
      email: 'ketoan@anphat.vn',
      contactName: null,
      receivableCreditDays: null,
      payableCreditDays: 30,
    });
  });

  it('takes each credit term from 0 to 999 days', () => {
    expect(
      partnerFormSchema.parse({ ...VALUES, receivableCreditDays: '0', payableCreditDays: '999' }),
    ).toMatchObject({ receivableCreditDays: 0, payableCreditDays: 999 });
  });

  it.each(['-1', '1.5', '7.5', '1,5', '1 000', '30 days', '1000'])(
    'refuses %j as credit days in either box, rather than reading it',
    (days) => {
      expect(
        getMessages({ ...VALUES, receivableCreditDays: days, payableCreditDays: days }),
      ).toEqual({
        receivableCreditDays: 'partner:form.error.creditDays',
        payableCreditDays: 'partner:form.error.creditDays',
      });
    },
  );

  it('refuses more digits than a number holds rather than taking them for no term', () => {
    const days = '9'.repeat(400);
    expect(getMessages({ ...VALUES, receivableCreditDays: days, payableCreditDays: days })).toEqual(
      {
        receivableCreditDays: 'partner:form.error.creditDays',
        payableCreditDays: 'partner:form.error.creditDays',
      },
    );
  });

  it('keeps the short name and the contact person within their limits', () => {
    expect(
      getMessages({
        ...VALUES,
        shortName: 'x'.repeat(PARTNER_SHORT_NAME_MAX_LENGTH + 1),
        contactName: 'x'.repeat(PARTNER_CONTACT_NAME_MAX_LENGTH + 1),
      }),
    ).toEqual({
      shortName: 'partner:form.error.tooLong',
      contactName: 'partner:form.error.tooLong',
    });
  });

  it('asks for the code and the name', () => {
    expect(getMessages({ ...VALUES, code: '  ', name: ' ' })).toEqual({
      code: 'common:validation.required',
      name: 'common:validation.required',
    });
  });

  it('rejects a code with a character the backend would refuse', () => {
    expect(getMessages({ ...VALUES, code: 'NCC 0001' })).toEqual({
      code: 'partner:form.error.codeFormat',
    });
  });

  it('asks for at least one role, at the first role box', () => {
    expect(getMessages({ ...VALUES, isCustomer: false, isSupplier: false })).toEqual({
      isCustomer: 'partner:form.error.roleRequired',
    });
  });

  it('asks an organization for its tax code, and lets an individual go without', () => {
    expect(getMessages({ ...VALUES, taxCode: ' ' })).toEqual({
      taxCode: 'partner:form.error.taxCodeRequired',
    });
    expect(
      partnerFormSchema.parse({ ...VALUES, kind: EPartnerKind.Individual, taxCode: '' }).taxCode,
    ).toBeNull();
  });

  it('names what is wrong with a tax code or an email, not that it is missing', () => {
    expect(getMessages({ ...VALUES, taxCode: '0101 234', email: 'ketoan@' })).toEqual({
      taxCode: 'partner:form.error.taxCodeFormat',
      email: 'common:validation.email',
    });
  });

  it('reports every field in one go, the cross-field rules included', () => {
    expect(
      getMessages({
        ...VALUES,
        name: '',
        isSupplier: false,
        taxCode: '',
        payableCreditDays: '7.5',
      }),
    ).toEqual({
      name: 'common:validation.required',
      isCustomer: 'partner:form.error.roleRequired',
      taxCode: 'partner:form.error.taxCodeRequired',
      payableCreditDays: 'partner:form.error.creditDays',
    });
  });
});
