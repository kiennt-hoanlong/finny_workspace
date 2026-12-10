import { EPartnerKind } from '@finny/shared';

import { createI18n } from '@/i18n';
import { partnerFixture } from '@/test-utils';

import {
  formatPartnerRoles,
  formatPartnerSummary,
  isNewPartnerName,
  toUpdatePartnerInput,
} from './format';

import type { TPartnerFormInput } from './schemas';

const t = createI18n('vi').getFixedT('vi', 'partner');

describe('formatPartnerRoles', () => {
  it('names every role the partner has', () => {
    expect(formatPartnerRoles({ isCustomer: true, isSupplier: true }, t)).toBe(
      'Khách hàng, Nhà cung cấp',
    );
    expect(formatPartnerRoles({ isCustomer: false, isSupplier: true }, t)).toBe('Nhà cung cấp');
  });

  it('is empty for a partner with no role', () => {
    expect(formatPartnerRoles({ isCustomer: false, isSupplier: false }, t)).toBe('');
  });
});

describe('formatPartnerSummary', () => {
  it('joins tax code, roles and phone as in the design', () => {
    expect(formatPartnerSummary({ ...partnerFixture, phone: '0243 123 4567' }, t)).toBe(
      'MST 0101234567 · Nhà cung cấp · 0243 123 4567',
    );
  });

  it('leaves out what the partner does not have', () => {
    expect(formatPartnerSummary({ ...partnerFixture, taxCode: null, phone: null }, t)).toBe(
      'Nhà cung cấp',
    );
    expect(
      formatPartnerSummary({ ...partnerFixture, isSupplier: false, taxCode: null, phone: null }, t),
    ).toBe('');
  });
});

describe('isNewPartnerName', () => {
  const partner = { name: 'Công ty TNHH Vật tư Minh An', aliases: ['Cty Minh An'] };

  it('knows the name and the other names, case and spaces aside', () => {
    expect(isNewPartnerName(partner, ' công ty tnhh  VẬT TƯ Minh An ')).toBe(false);
    expect(isNewPartnerName(partner, 'CTY MINH AN')).toBe(false);
  });

  it('tells a name the partner does not go by yet', () => {
    expect(isNewPartnerName(partner, 'Minh An Materials')).toBe(true);
  });
});

describe('toUpdatePartnerInput', () => {
  const person: TPartnerFormInput = {
    code: 'NCC-05',
    name: 'Nguyễn Văn An',
    shortName: null,
    kind: EPartnerKind.Individual,
    isCustomer: false,
    isSupplier: true,
    taxCode: '******4567',
    address: null,
    phone: null,
    email: null,
    contactName: null,
    receivableCreditDays: null,
    payableCreditDays: null,
  };
  const saved = { taxCode: '******4567' };

  it("leaves out an individual's masked tax code left as it came, and the code (QT-34 a)", () => {
    const input = toUpdatePartnerInput(person, saved);

    expect(input).not.toHaveProperty('taxCode');
    expect(input).not.toHaveProperty('code');
    expect(input).toMatchObject({ name: 'Nguyễn Văn An', kind: EPartnerKind.Individual });
  });

  it('sends a tax code typed in place of the masked one, or the box cleared', () => {
    expect(toUpdatePartnerInput({ ...person, taxCode: '8001234568' }, saved)).toMatchObject({
      taxCode: '8001234568',
    });
    expect(toUpdatePartnerInput({ ...person, taxCode: null }, saved)).toMatchObject({
      taxCode: null,
    });
  });

  it("sends an organization's tax code, which never comes masked", () => {
    const organization = { ...person, kind: EPartnerKind.Organization, taxCode: '0101234567' };

    expect(toUpdatePartnerInput(organization, { taxCode: '0101234567' })).toMatchObject({
      taxCode: '0101234567',
    });
  });
});
