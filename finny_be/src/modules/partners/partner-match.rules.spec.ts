import { EPartnerDuplicateSignal } from '@finny/shared';
import { findSharedSignals, IMatchablePartner, toPartnerMatchName } from './partner-match.rules';

const partner = (name: string, change: Partial<IMatchablePartner> = {}): IMatchablePartner => ({
  name,
  aliases: [],
  taxCode: null,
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

    it('matches nothing on empty or missing values', () => {
      const first = partner('Công ty TNHH', { phone: ' - ', taxCode: null });
      const second = partner('Cty TNHH', { phone: '.', taxCode: '0101234567' });

      expect(findSharedSignals(first, second)).toEqual([]);
    });
  });
});
