import { EPartnerDuplicateSignal } from '@finny/shared';
import { findDuplicatePairs, IScannedPartner, pairKey } from './partner-duplicate-pairs';

const { TaxCode, BankAccount, SameName, SimilarName, Phone } = EPartnerDuplicateSignal;

let serial = 0;

const partner = (code: string, change: Partial<IScannedPartner> = {}): IScannedPartner => {
  serial += 1;
  return {
    id: `id-${code}`,
    code,
    name: `Đối tác ${code}`,
    createdAt: new Date(Date.UTC(2027, 0, 1, 0, serial)),
    aliases: [],
    taxCode: null,
    identityNo: null,
    internalCompanyId: null,
    phone: null,
    email: null,
    bankAccounts: [],
    ...change,
  };
};

const summary = (pairs: ReturnType<typeof findDuplicatePairs>): [string, string, string[]][] =>
  pairs
    .map(({ first, second, signals }): [string, string, string[]] => [
      first.code,
      second.code,
      signals,
    ])
    .sort(([first], [second]) => first.localeCompare(second));

describe('findDuplicatePairs (QT-23 b)', () => {
  const minhAn = partner('DT00125', {
    name: 'Công ty TNHH Vật tư Minh An',
    taxCode: '0101234567',
    phone: '024 3888 0002',
  });
  const cty = partner('DT00131', { name: 'Cty Minh An', taxCode: '0101234567' });
  const caller = partner('DT00140', { name: 'Hà Thành', phone: '024.3888.0002' });
  const unrelated = partner('DT00150', { name: 'Đông Anh' });

  it('finds each pair once, the partner created later first', () => {
    expect(summary(findDuplicatePairs([minhAn, cty, caller, unrelated]))).toEqual([
      ['DT00131', 'DT00125', [TaxCode, SimilarName]],
      ['DT00140', 'DT00125', [Phone]],
    ]);
  });

  it('finds the pairs of one partner only, when asked', () => {
    expect(summary(findDuplicatePairs([minhAn, cty, caller], 'id-DT00140'))).toEqual([
      ['DT00140', 'DT00125', [Phone]],
    ]);
  });

  it('matches the aliases, the bank accounts and the company of the group (QT-06 c)', () => {
    const kept = partner('NCC-01', {
      name: 'Giấy An Phát',
      aliases: [{ name: 'Công ty CP Hoa Sen' }],
      internalCompanyId: 'mindra',
    });
    const printer = partner('NCC-02', {
      name: 'Hoa Sen',
      bankAccounts: [{ accountNo: '0011004567890' }],
    });
    const mindra = partner('NCC-03', { name: 'Mindra', internalCompanyId: 'mindra' });
    const payee = partner('NCC-04', {
      name: 'Khác',
      bankAccounts: [{ accountNo: '0011004567890' }],
    });

    expect(summary(findDuplicatePairs([kept, printer, mindra, payee]))).toEqual([
      ['NCC-02', 'NCC-01', [SameName]],
      ['NCC-03', 'NCC-01', [TaxCode]],
      ['NCC-04', 'NCC-02', [BankAccount]],
    ]);
  });

  it('keys a pair the same way round both ways', () => {
    expect(pairKey('a', 'b')).toBe(pairKey('b', 'a'));
  });
});
