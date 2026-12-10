import { EPartnerKind } from '@finny/shared';

import { createPartnerMergeSuggestSchema, partnerFormSchema } from './schemas';

import type { TPartnerFormValues } from './schemas';

const VALUES: TPartnerFormValues = {
  code: 'NCC0001',
  name: 'Công ty TNHH Giấy An Phát',
  kind: EPartnerKind.Organization,
  isCustomer: false,
  isSupplier: true,
  taxCode: '0101234567',
  address: '',
  phone: '',
  email: '',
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
      taxCode: ' 0101234567-a ',
      address: '  12 Láng Hạ ',
      email: ' ketoan@anphat.vn ',
    });

    expect(input).toEqual({
      code: 'NCC0001',
      name: 'Công ty TNHH Giấy An Phát',
      kind: EPartnerKind.Organization,
      isCustomer: false,
      isSupplier: true,
      taxCode: '0101234567-A',
      address: '12 Láng Hạ',
      phone: null,
      email: 'ketoan@anphat.vn',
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
    expect(getMessages({ ...VALUES, name: '', isSupplier: false, taxCode: '' })).toEqual({
      name: 'common:validation.required',
      isCustomer: 'partner:form.error.roleRequired',
      taxCode: 'partner:form.error.taxCodeRequired',
    });
  });
});

describe('createPartnerMergeSuggestSchema', () => {
  const schema = createPartnerMergeSuggestSchema('pt-131');

  /** The messages of a pick, as the dialog shows them. */
  const getPickMessages = (secondPartnerId: string): string[] => {
    const result = schema.safeParse({ secondPartnerId });
    return result.success ? [] : result.error.issues.map((issue) => issue.message);
  };

  it('pairs the partner of the page with the one picked: the body of a create request', () => {
    expect(schema.parse({ secondPartnerId: 'pt-125' })).toEqual({
      firstPartnerId: 'pt-131',
      secondPartnerId: 'pt-125',
    });
  });

  it('asks for a partner, and refuses the partner of the page itself (1a)', () => {
    expect(getPickMessages('')).toEqual(['common:validation.required']);
    expect(getPickMessages('pt-131')).toEqual(['partner:merge.suggest.samePartner']);
  });
});
