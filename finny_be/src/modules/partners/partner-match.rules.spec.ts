import { EPartnerDuplicateSignal, isHeldByPartner, toPartnerMatchName } from '@finny/shared';
import { findSharedSignals, IMatchablePartner } from './partner-match.rules';

const partner = (name: string, change: Partial<IMatchablePartner> = {}): IMatchablePartner => ({
  name,
  aliases: [],
  taxCode: null,
  identityNo: null,
  internalCompanyId: null,
  phone: null,
  email: null,
  bankAccounts: [],
  ...change,
});

describe('partner match rules (QT-21)', () => {
  describe('toPartnerMatchName', () => {
    it.each([
      ['công ty tnhh abc', 'abc'],
      ['Công ty TNHH ABC', 'abc'],
      ['ABC', 'abc'],
      ['Cty Minh An', 'minh an'],
      ['Công ty TNHH Vật tư Minh An', 'vat tu minh an'],
      ['CÔNG TY CỔ PHẦN Thương mại & Dịch vụ Đông Á', 'dong a'],
      ['Cty TNHH MTV  Hoàng-Long (HN)', 'hoang long hn'],
      ['Công ty TNHH', ''],
    ])('turns "%s" into "%s"', (name, matchName) => {
      expect(toPartnerMatchName(name)).toBe(matchName);
    });

    it('leaves a legal-form word alone inside another word', () => {
      expect(toPartnerMatchName('Cptech Congtyx')).toBe('cptech congtyx');
    });
  });

  describe('isHeldByPartner (QT-27.1 e)', () => {
    const minhAn = { name: 'Công ty TNHH Vật tư Minh An', aliases: ['Thiết bị An Phú'] };

    it.each([
      ['the name in capitals, without marks', 'CONG TY TNHH VAT TU MINH AN'],
      ['a part of the name, whole words', 'Cty Minh An'],
      ['the name and more', 'CONG TY CP VAT TU MINH AN CN HA NOI'],
      ['an alias', 'CTY TNHH THIET BI AN PHU'],
    ])('takes %s', (_case, holder) => {
      expect(isHeldByPartner(holder, minhAn)).toBe(true);
    });

    it.each([
      ['a person', 'NGUYEN VAN A'],
      ['another company', 'CONG TY TNHH THUONG MAI AN BINH'],
      ['a name that only starts alike', 'VAT TU MINH ANH'],
      ['legal-form words alone', 'CONG TY TNHH'],
    ])('does not take %s', (_case, holder) => {
      expect(isHeldByPartner(holder, minhAn)).toBe(false);
    });

    it('compares a partner named by legal-form words alone with the same name only', () => {
      const partner = { name: 'Công ty CP Thương mại Dịch vụ', aliases: [] };

      expect(isHeldByPartner('CONG TY CP THUONG MAI DICH VU', partner)).toBe(true);
      expect(isHeldByPartner('CONG TY TNHH', partner)).toBe(false);
      expect(isHeldByPartner('MINH AN', partner)).toBe(false);
    });

    it('compares names of another alphabet whole', () => {
      const partner = { name: 'Газпром', aliases: ['Gazprom PJSC'] };

      expect(isHeldByPartner('ГАЗПРОМ', partner)).toBe(true);
      expect(isHeldByPartner('Роснефть', partner)).toBe(false);
      expect(isHeldByPartner('GAZPROM', partner)).toBe(true);
    });
  });

  describe('findSharedSignals', () => {
    it('finds the shared tax code, account, name, phone and email, strongest first', () => {
      const first = partner('Cty Minh An', {
        taxCode: '0101234567',
        phone: '024 3888 0002',
        email: 'KeToan@MinhAn.vn',
        bankAccounts: [{ accountNo: '0011004567890' }],
      });
      const second = partner('Công ty TNHH Minh An', {
        taxCode: '0101234567',
        phone: '024.3888.0002',
        email: 'ketoan@minhan.vn ',
        bankAccounts: [{ accountNo: '999' }, { accountNo: '0011004567890' }],
      });

      expect(findSharedSignals(first, second)).toEqual([
        EPartnerDuplicateSignal.TaxCode,
        EPartnerDuplicateSignal.BankAccount,
        EPartnerDuplicateSignal.SameName,
        EPartnerDuplicateSignal.Phone,
        EPartnerDuplicateSignal.Email,
      ]);
    });

    it('calls names close when one lies whole inside the other, word by word', () => {
      expect(
        findSharedSignals(partner('Cty Minh An'), partner('Công ty TNHH Vật tư Minh An')),
      ).toEqual([EPartnerDuplicateSignal.SimilarName]);
      expect(findSharedSignals(partner('Minh A'), partner('Minh An'))).toEqual([]);
    });

    it('compares the aliases as names', () => {
      const first = partner('DNTN Bình Minh', { aliases: [{ name: 'Cty Minh An' }] });

      expect(findSharedSignals(first, partner('Minh An'))).toEqual([
        EPartnerDuplicateSignal.SameName,
      ]);
    });

    it('finds the shared ID number after the tax code', () => {
      const first = partner('Nguyễn Văn A', {
        taxCode: '001085012345',
        identityNo: '001085012345',
      });
      const second = partner('Trần Văn B', { taxCode: '001085012345', identityNo: '001085012345' });

      expect(findSharedSignals(first, second)).toEqual([
        EPartnerDuplicateSignal.TaxCode,
        EPartnerDuplicateSignal.IdentityNo,
      ]);
    });

    it('counts two partners of one company of the group as one tax code (QT-06 c)', () => {
      const first = partner('Mindra', { internalCompanyId: 'co-mindra' });
      const second = partner('Hoàn Long', {
        internalCompanyId: 'co-mindra',
        taxCode: '0101234567',
      });

      expect(findSharedSignals(first, second)).toEqual([EPartnerDuplicateSignal.TaxCode]);
      expect(findSharedSignals(first, partner('Khác', { internalCompanyId: 'co-hl' }))).toEqual([]);
    });

    it('matches nothing on empty or missing values', () => {
      const first = partner('Công ty TNHH', { phone: ' - ', taxCode: null });
      const second = partner('Cty TNHH', { phone: '.', taxCode: '0101234567' });

      expect(findSharedSignals(first, second)).toEqual([]);
    });
  });
});
