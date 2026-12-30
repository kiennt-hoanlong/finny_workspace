import {
  EPartnerDuplicateSignal,
  EPartnerKind,
  EPartnerSource,
  EPartnerStatus,
  maskPartnerNumber,
  WALK_IN_PARTNER_CODE,
  WALK_IN_PARTNER_NAME,
} from '@finny/shared';

import {
  hoanLongFixture,
  mindraFixture,
  partnerBankAccountFixture,
  partnerCompanySettingFixture,
  partnerFixture,
} from './fixtures';

import type {
  ICodedRef,
  IPartner,
  IPartnerBankAccount,
  IPartnerCompanySetting,
  IPartnerDuplicateCandidate,
  IPartnerDuplicateSuggestion,
  IPartnerRevealedNumbers,
} from '@finny/shared';

/** The numbers of `individualPartnerFixture` in full, as "Hiện" gives them. */
const INDIVIDUAL_NUMBERS = {
  taxCode: '8012345678',
  identityNo: '001090012345',
  otherIdentityNo: '079090014567',
  accountNo: '0021000987654',
} as const;

/**
 * A person (QT-34): the tax code, the ID numbers and the bank account numbers come masked to
 * their last 4 characters, in the list, the detail and every write response.
 */
export const individualPartnerFixture: IPartner = {
  ...partnerFixture,
  id: 'pt-130',
  code: 'DT00130',
  name: 'Nguyễn Văn An',
  kind: EPartnerKind.Individual,
  isCustomer: true,
  isSupplier: false,
  taxCode: maskPartnerNumber(INDIVIDUAL_NUMBERS.taxCode),
  identityNo: maskPartnerNumber(INDIVIDUAL_NUMBERS.identityNo),
  otherIdentityNos: [maskPartnerNumber(INDIVIDUAL_NUMBERS.otherIdentityNo)],
  groups: [],
};

/** "Khách lẻ", the partner that comes with Finny (QT-37). */
export const walkInPartnerFixture: IPartner = {
  ...partnerFixture,
  id: 'pt-walk-in',
  code: WALK_IN_PARTNER_CODE,
  name: WALK_IN_PARTNER_NAME,
  taxCode: null,
  isCustomer: true,
  isSupplier: false,
  source: EPartnerSource.Seeded,
};

/** The bank account of `individualPartnerFixture`, masked like its other numbers. */
export const individualBankAccountFixture: IPartnerBankAccount = {
  ...partnerBankAccountFixture,
  id: 'pba-130',
  accountNo: maskPartnerNumber(INDIVIDUAL_NUMBERS.accountNo),
  accountHolder: individualPartnerFixture.name,
};

/** "Hiện" on `individualPartnerFixture`. */
export const individualRevealedNumbersFixture: IPartnerRevealedNumbers = {
  taxCode: INDIVIDUAL_NUMBERS.taxCode,
  identityNo: INDIVIDUAL_NUMBERS.identityNo,
  otherIdentityNos: [INDIVIDUAL_NUMBERS.otherIdentityNo],
  bankAccounts: [{ id: individualBankAccountFixture.id, accountNo: INDIVIDUAL_NUMBERS.accountNo }],
};

/** "Đối tác ở nước ngoài" (QT-04): the tax code is optional and free of the Vietnamese format. */
export const foreignPartnerFixture: IPartner = {
  ...partnerFixture,
  id: 'pt-131',
  code: 'DT00131',
  name: 'Northwind Trading Ltd',
  isForeign: true,
  taxCode: 'GB 123/456',
  groups: [],
};

/** Made by "Tạo nhanh" from a voucher (QT-27). */
export const quickCreatePartnerFixture: IPartner = {
  ...partnerFixture,
  id: 'pt-132',
  code: 'DT00132',
  name: 'Cửa hàng Bình Minh',
  source: EPartnerSource.QuickCreate,
  groups: [],
};

/** A partner that goes by other names too: "Dùng đối tác này" and merges add them (QT-26). */
export const partnerWithAliasesFixture: IPartner = {
  ...partnerFixture,
  aliases: ['Cty Minh An', 'Minh An Paper'],
};

/** The partner offered by the default suggestion (`partnerDuplicateSuggestionFixtures`). */
const suggestedPartner: IPartnerDuplicateCandidate = {
  id: 'pt-125',
  code: 'DT00125',
  name: 'Công ty TNHH Vật tư Minh An',
  taxCode: '0101234567',
  address: '12 Láng Hạ, Đống Đa, Hà Nội',
  status: EPartnerStatus.Active,
  isInternal: false,
};

/** QT-22 g: the partner offered is not in use; it has to be used again before it is used. */
export const inactiveDuplicateSuggestionFixture: IPartnerDuplicateSuggestion = {
  partner: { ...suggestedPartner, id: 'pt-140', code: 'DT00140', status: EPartnerStatus.Inactive },
  signals: [EPartnerDuplicateSignal.SameName],
  matchedMerged: null,
};

/** QT-22 d: the tax code typed belongs to one of our own companies. */
export const internalDuplicateSuggestionFixture: IPartnerDuplicateSuggestion = {
  partner: {
    ...suggestedPartner,
    id: 'pt-141',
    code: 'DT00141',
    name: hoanLongFixture.name,
    isInternal: true,
  },
  signals: [EPartnerDuplicateSignal.TaxCode],
  matchedMerged: null,
};

/** QT-21 f: the entry matched DT00131, which was merged into the partner offered. */
export const mergedDuplicateSuggestionFixture: IPartnerDuplicateSuggestion = {
  partner: { ...suggestedPartner, id: 'pt-142', code: 'DT00142' },
  signals: [EPartnerDuplicateSignal.Email],
  matchedMerged: { id: 'pt-131', code: 'DT00131', name: 'Minh An cũ' },
};

/** Mindra saved its own accounts, limit and terms for `partnerFixture` (UC 4.7). */
export const savedCompanySettingFixture: IPartnerCompanySetting = {
  company: { id: mindraFixture.id, code: mindraFixture.code, name: mindraFixture.name },
  isCompanyActive: true,
  saved: {
    receivableAccountCode: '1311',
    payableAccountCode: '3311',
    creditLimit: '500000000',
    receivableCreditDays: 45,
    payableCreditDays: null,
  },
  applied: {
    receivableAccountCode: '1311',
    payableAccountCode: '3311',
    creditLimit: '500000000',
    receivableCreditDays: 45,
    payableCreditDays: partnerFixture.payableCreditDays,
  },
  canUpdate: true,
  updatedAt: '2027-01-15T02:00:00.000Z',
};

/** What the two boxes of accounts offer at a company (UC 4.7), by code. */
export const settingAccountFixtures: ICodedRef[] = [
  ['1121', 'Tiền gửi ngân hàng VND'],
  ['131', 'Phải thu của khách hàng'],
  ['1311', 'Phải thu khách hàng dự án'],
  ['331', 'Phải trả cho người bán'],
  ['3311', 'Phải trả người bán dự án'],
].map(([code = '', name = '']) => ({ id: `acc-${code}`, code, name }));

/** A company where the user may view the directory but not change it (QT-19 b). */
export const readOnlyCompanySettingFixture: IPartnerCompanySetting = {
  ...partnerCompanySettingFixture,
  canUpdate: false,
};
