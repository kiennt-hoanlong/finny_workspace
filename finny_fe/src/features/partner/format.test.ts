import { EPartnerDuplicateSignal, EPartnerMergeSuggestionOrigin } from '@finny/shared';

import { createI18n } from '@/i18n';
import { partnerFixture } from '@/test-utils';

import {
  formatPartnerLabel,
  formatPartnerMergeBasis,
  formatPartnerRoles,
  formatPartnerSummary,
} from './format';

const t = createI18n('vi').getFixedT('vi', 'partner');
const tEn = createI18n('en').getFixedT('en', 'partner');

describe('formatPartnerLabel', () => {
  it('writes the code, then the name', () => {
    expect(formatPartnerLabel({ code: 'DT00131', name: 'Cty Minh An' })).toBe(
      'DT00131 Cty Minh An',
    );
  });
});

describe('formatPartnerMergeBasis', () => {
  it('names every signal the pair shared, in the order the API sends them', () => {
    expect(
      formatPartnerMergeBasis(
        {
          signals: [EPartnerDuplicateSignal.TaxCode, EPartnerDuplicateSignal.SimilarName],
          origin: EPartnerMergeSuggestionOrigin.SystemScan,
        },
        tEn,
      ),
    ).toBe('Same tax code, Similar name');
    expect(
      formatPartnerMergeBasis(
        {
          signals: [EPartnerDuplicateSignal.TaxCode],
          origin: EPartnerMergeSuggestionOrigin.UserSuggested,
        },
        t,
      ),
    ).toBe('Trùng mã số thuế');
  });

  it('says how the suggestion came about when the pair shares no signal', () => {
    expect(
      formatPartnerMergeBasis(
        { signals: [], origin: EPartnerMergeSuggestionOrigin.UserSuggested },
        tEn,
      ),
    ).toBe('Suggested by a user');
    expect(
      formatPartnerMergeBasis(
        { signals: [], origin: EPartnerMergeSuggestionOrigin.CreatedDespiteHint },
        tEn,
      ),
    ).toBe('Created despite a duplicate hint');
  });
});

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
