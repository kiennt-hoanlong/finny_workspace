import { EPartnerDuplicateSignal, EPartnerKind } from '@finny/shared';

import { createI18n } from '@/i18n';
import {
  foreignPartnerFixture,
  inactiveDuplicateSuggestionFixture,
  individualPartnerFixture,
  internalCompanyFixture,
  partnerFixture,
} from '@/test-utils';

import {
  formatPartnerDuplicateSignals,
  formatPartnerDuplicateSummary,
  formatPartnerRoles,
  formatPartnerSummary,
  isNewPartnerName,
  toFindPartnerDuplicatesInput,
  toPartnerFormValues,
  toUpdatePartnerInput,
} from './format';

import type { TPartnerFormInput } from './schemas';

const t = createI18n('vi').getFixedT('vi', 'partner');

/** What the form of `individualPartnerFixture` gives when its masked numbers are left as they came. */
const UNTOUCHED_INDIVIDUAL_INPUT: TPartnerFormInput = {
  code: 'DT00130',
  name: 'Nguyễn Văn An',
  shortName: null,
  kind: EPartnerKind.Individual,
  isCustomer: true,
  isSupplier: false,
  isForeign: false,
  taxCode: '******5678',
  identityNo: '********2345',
  internalCompanyId: null,
  address: null,
  phone: null,
  email: null,
  contactName: null,
  receivableCreditDays: null,
  payableCreditDays: 30,
};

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

describe('formatPartnerDuplicateSignals', () => {
  it('names what a likely duplicate matched on, in the order given (QT-21 d)', () => {
    expect(
      formatPartnerDuplicateSignals(
        [EPartnerDuplicateSignal.TaxCode, EPartnerDuplicateSignal.SameName],
        t,
      ),
    ).toBe('Mã số thuế, Tên');
    expect(formatPartnerDuplicateSignals([EPartnerDuplicateSignal.Email], t)).toBe('Email');
  });

  it('has a label for every signal the backend may give', () => {
    Object.values(EPartnerDuplicateSignal).forEach((signal) => {
      expect(formatPartnerDuplicateSignals([signal], t)).not.toContain('duplicate.signal');
    });
  });
});

describe('formatPartnerDuplicateSummary', () => {
  it('gives the tax code and the match of a card, as in the design', () => {
    expect(formatPartnerDuplicateSummary(inactiveDuplicateSuggestionFixture, t)).toBe(
      'MST 0101234567 · khớp theo Tên',
    );
  });

  it('leaves out a tax code the partner does not have', () => {
    const { partner } = inactiveDuplicateSuggestionFixture;
    expect(
      formatPartnerDuplicateSummary(
        { ...inactiveDuplicateSuggestionFixture, partner: { ...partner, taxCode: null } },
        t,
      ),
    ).toBe('khớp theo Tên');
  });
});

describe('toFindPartnerDuplicatesInput', () => {
  it('sends the search what it compares, and nothing else (QT-21 a)', () => {
    expect(
      toFindPartnerDuplicatesInput({
        ...UNTOUCHED_INDIVIDUAL_INPUT,
        taxCode: '8012345678',
        identityNo: '001090012345',
        phone: '0243 123 4567',
        email: 'an@example.vn',
      }),
    ).toStrictEqual({
      name: 'Nguyễn Văn An',
      kind: EPartnerKind.Individual,
      taxCode: '8012345678',
      identityNo: '001090012345',
      phone: '0243 123 4567',
      email: 'an@example.vn',
    });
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

describe('toPartnerFormValues', () => {
  it('fills the form with an organization, its numbers in full', () => {
    expect(toPartnerFormValues(partnerFixture)).toMatchObject({
      kind: EPartnerKind.Organization,
      isForeign: false,
      taxCode: '0101234567',
      identityNo: '',
      isInternal: false,
      internalCompanyId: '',
      savedInternalCompany: null,
    });
  });

  it('fills the numbers of a person as they came, masked: nothing is revealed (QT-34 a)', () => {
    expect(toPartnerFormValues(individualPartnerFixture)).toMatchObject({
      kind: EPartnerKind.Individual,
      taxCode: '******5678',
      identityNo: '********2345',
    });
  });

  it('ticks "Nước ngoài" for a foreign partner, its tax code as it is written there', () => {
    expect(toPartnerFormValues(foreignPartnerFixture)).toMatchObject({
      isForeign: true,
      taxCode: 'GB 123/456',
    });
  });

  it('ticks "Công ty trong nhóm" with the company the partner stands for', () => {
    expect(
      toPartnerFormValues({ ...partnerFixture, internalCompany: internalCompanyFixture }),
    ).toMatchObject({
      isInternal: true,
      internalCompanyId: 'co-mindra',
      savedInternalCompany: internalCompanyFixture,
    });
  });
});

describe('toUpdatePartnerInput', () => {
  it('sends neither the code nor a number left masked: the backend keeps them (QT-34 a)', () => {
    expect(
      toUpdatePartnerInput(UNTOUCHED_INDIVIDUAL_INPUT, individualPartnerFixture),
    ).toStrictEqual({
      name: 'Nguyễn Văn An',
      shortName: null,
      kind: EPartnerKind.Individual,
      isCustomer: true,
      isSupplier: false,
      isForeign: false,
      internalCompanyId: null,
      address: null,
      phone: null,
      email: null,
      contactName: null,
      receivableCreditDays: null,
      payableCreditDays: 30,
    });
  });

  it('sends a number typed over its mask, and null for one cleared', () => {
    expect(
      toUpdatePartnerInput(
        { ...UNTOUCHED_INDIVIDUAL_INPUT, taxCode: '8012345679', identityNo: null },
        individualPartnerFixture,
      ),
    ).toMatchObject({ taxCode: '8012345679', identityNo: null });
  });

  it("sends an organization's tax code, which never comes masked", () => {
    const organization = {
      ...UNTOUCHED_INDIVIDUAL_INPUT,
      kind: EPartnerKind.Organization,
      taxCode: '0101234567',
      identityNo: null,
    };

    expect(toUpdatePartnerInput(organization, partnerFixture)).toMatchObject({
      taxCode: '0101234567',
      identityNo: null,
    });
  });
});
