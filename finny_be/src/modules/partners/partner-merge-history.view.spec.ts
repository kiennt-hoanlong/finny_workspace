import {
  EPartnerDuplicateSignal,
  EPartnerKind,
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
  EPartnerSource,
  EPartnerStatus,
  maskPartnerNumber,
} from '@finny/shared';
import { readMergedPartner, toPartnerMergeView } from './partner-merge-history.view';

const minhAn = { id: 'pt-131', code: 'DT00131', name: 'Cty Minh An' };
const vatTu = { id: 'pt-125', code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' };
const chiefAccountant = { id: 'u-ktt', name: 'Kế toán trưởng' };
const MERGED_AT = new Date('2027-01-12T03:00:00.000Z');

const merge = (over: Partial<Parameters<typeof toPartnerMergeView>[0]> = {}) => ({
  id: 'pms-1',
  firstPartner: { ...minhAn, status: EPartnerStatus.Merged, internalCompany: null },
  secondPartner: { ...vatTu, status: EPartnerStatus.Active, internalCompany: null },
  signals: [EPartnerDuplicateSignal.TaxCode],
  origin: EPartnerMergeSuggestionOrigin.SystemScan,
  createdBy: null,
  createdAt: new Date('2027-01-11T03:00:00.000Z'),
  status: EPartnerMergeSuggestionStatus.Merged,
  decidedBy: chiefAccountant,
  decidedAt: MERGED_AT,
  keptPartnerId: vatTu.id,
  verificationNote: null,
  movedVoucherCount: 2,
  ...over,
});

/** What the first merges kept: neither `isForeign`, the ID numbers nor a bank typed in. */
const snapshot = {
  ...minhAn,
  shortName: null,
  aliases: [{ name: 'Minh An' }],
  kind: EPartnerKind.Organization,
  isCustomer: false,
  isSupplier: true,
  taxCode: '0101234567',
  address: null,
  phone: null,
  email: null,
  contactName: null,
  receivableCreditDays: null,
  payableCreditDays: 30,
  note: null,
  status: EPartnerStatus.Active,
  source: EPartnerSource.Excel,
  internalCompany: null,
  mergedInto: null,
  groups: [{ group: { id: 'pg-1', code: 'VT', name: 'Vật tư' } }],
  createdAt: '2027-01-05T02:10:00.000Z',
  updatedAt: '2027-01-05T02:10:00.000Z',
  bankAccounts: [
    {
      id: 'pba-1',
      bank: {
        id: 'b-1',
        code: 'VCB',
        name: 'Ngân hàng Ngoại thương',
        shortName: 'Vietcombank',
        swiftCode: null,
      },
      accountNo: '0011004567890',
      accountHolder: 'CTY MINH AN',
      branch: null,
      isDefault: true,
      isActive: true,
      createdAt: '2027-01-05T02:10:00.000Z',
      updatedAt: '2027-01-05T02:10:00.000Z',
    },
  ],
};

describe('toPartnerMergeView', () => {
  it('tells the partner merged from the one kept, whichever the suggestion started from', () => {
    expect(toPartnerMergeView(merge())).toEqual({
      id: 'pms-1',
      mergedAt: MERGED_AT,
      merged: minhAn,
      kept: vatTu,
      signals: [EPartnerDuplicateSignal.TaxCode],
      sharesInternalCompany: false,
      origin: EPartnerMergeSuggestionOrigin.SystemScan,
      confirmedBy: chiefAccountant,
      verificationNote: null,
      movedVoucherCount: 2,
    });
    expect(toPartnerMergeView(merge({ keptPartnerId: minhAn.id }))).toMatchObject({
      merged: vatTu,
      kept: minhAn,
    });
  });
});

describe('readMergedPartner', () => {
  it('reads the partner as the merge kept it, as the page of a partner gives one', () => {
    const { partner, bankAccounts } = readMergedPartner(snapshot);

    expect(partner).toMatchObject({
      ...minhAn,
      aliases: ['Minh An'],
      isForeign: false,
      taxCode: '0101234567',
      identityNo: null,
      otherIdentityNos: [],
      groups: [{ id: 'pg-1', code: 'VT', name: 'Vật tư' }],
      createdAt: new Date('2027-01-05T02:10:00.000Z'),
    });
    expect(bankAccounts).toEqual([
      expect.objectContaining({ accountNo: '0011004567890', foreignBank: null, isDefault: true }),
    ]);
  });

  it('masks the numbers of a person, which it holds in full (QT-34 a)', () => {
    const { partner, bankAccounts } = readMergedPartner({
      ...snapshot,
      kind: EPartnerKind.Individual,
      identityNo: '001090012345',
      otherIdentityNos: ['012345678'],
    });

    expect(partner).toMatchObject({
      taxCode: maskPartnerNumber('0101234567'),
      identityNo: maskPartnerNumber('001090012345'),
      otherIdentityNos: [maskPartnerNumber('012345678')],
    });
    expect(bankAccounts[0]?.accountNo).toBe(maskPartnerNumber('0011004567890'));
  });

  it('does not guess at one that is not whole', () => {
    expect(() => readMergedPartner({ ...snapshot, code: undefined })).toThrow();
    expect(() => readMergedPartner(null)).toThrow();
  });
});
