import {
  EPartnerDuplicateSignal,
  EPartnerIdentityField,
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
  EPartnerSource,
  EPartnerStatus,
} from '@finny/shared';

import {
  hoanLongFixture,
  mindraFixture,
  partnerBankAccountFixture,
  partnerFixture,
  sessionUserFixture,
} from './fixtures';

import type {
  ICodedRef,
  IPartner,
  IPartnerMergeDecision,
  IPartnerMergeSide,
  IPartnerMergeSuggestion,
  IPartnerMergeSuggestionSummary,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

/** The data of design 4.9: a partner with only what the compare page looks at changed. */
const designPartner = (partner: Pick<IPartner, 'id' | 'code' | 'name'> & Partial<IPartner>) => ({
  ...partnerFixture,
  groups: [],
  ...partner,
});

const codedRef = ({ id, code, name }: ICodedRef): ICodedRef => ({ id, code, name });

/** Release 0 has no vouchers and no balances: merging moves only the names. */
const side = (partner: IPartner): IPartnerMergeSide => ({
  partner,
  bankAccounts: [],
  balances: [],
  ifMerged: {
    unpostedVouchers: [],
    postedVoucherCount: 0,
    aliasesAdded: [partner.name, ...partner.aliases],
  },
});

const vatTuMinhAn = designPartner({
  id: 'pt-125',
  code: 'DT00125',
  name: 'Công ty TNHH Vật tư Minh An',
  address: '12 Lê Thanh Nghị, Hai Bà Trưng, Hà Nội',
  createdAt: '2026-11-20T03:00:00.000Z',
});
const ctyMinhAn = designPartner({
  id: 'pt-131',
  code: 'DT00131',
  name: 'Cty Minh An',
  isCustomer: true,
  isSupplier: false,
  source: EPartnerSource.Excel,
  createdAt: '2027-01-05T02:10:00.000Z',
});
const inHoaSen = designPartner({
  id: 'pt-126',
  code: 'DT00126',
  name: 'Công ty CP In Hoa Sen',
  taxCode: '0108765432',
  source: EPartnerSource.Excel,
  createdAt: '2027-01-05T02:05:00.000Z',
});
const inHoaSenKhac = designPartner({
  id: 'pt-136',
  code: 'DT00136',
  name: 'In Hoa Sen',
  taxCode: '0108765439',
  createdAt: '2027-01-12T04:00:00.000Z',
});
const mindraNoiBo = designPartner({
  id: 'pt-141',
  code: 'DT00141',
  name: 'Công ty Mindra',
  taxCode: '0109999888',
  internalCompany: codedRef(mindraFixture),
  createdAt: '2026-12-01T02:00:00.000Z',
});
const mindraNgoai = designPartner({
  id: 'pt-142',
  code: 'DT00142',
  name: 'Mindra',
  taxCode: '0109999888',
  createdAt: '2027-01-14T02:00:00.000Z',
});

const accountantUserRef = { id: 'u-2', name: 'Trần Thị Hạnh' };

/** A decision by the accountant u-2, with nothing else set: each closed fixture sets its part. */
const decisionBase: IPartnerMergeDecision = {
  decidedBy: accountantUserRef,
  decidedAt: '2027-01-15T02:00:00.000Z',
  rejectReason: null,
  mergedElsewhereInto: null,
  kept: null,
  merged: null,
  movedVoucherCount: null,
  verificationNote: null,
  misaCompanies: [],
};

/**
 * Design 4.9 steps 1 and 4: an import row "Cty Minh An" was created beside DT00125, which shares
 * its tax code, by someone not an accountant (QT-22 f). Seen by an accountant.
 */
export const partnerMergeSuggestionFixture: IPartnerMergeSuggestion = {
  id: 'pms-1',
  first: side(ctyMinhAn),
  second: { ...side(vatTuMinhAn), bankAccounts: [partnerBankAccountFixture] },
  signals: [EPartnerDuplicateSignal.TaxCode, EPartnerDuplicateSignal.SimilarName],
  sharesInternalCompany: false,
  origin: EPartnerMergeSuggestionOrigin.CreatedDespiteHint,
  createdBy: { id: 'u-4', name: 'Lê Minh Châu' },
  createdAt: '2027-01-05T02:10:00.000Z',
  status: EPartnerMergeSuggestionStatus.Pending,
  suggestedKeepId: vatTuMinhAn.id,
  identityMismatches: [],
  isBlockedByInternalCompany: false,
  decision: null,
  viewer: { canDecide: true },
};

/** Design 4.9 step 3: the same suggestion, seen by someone not an accountant (UC 4.9 1c). */
export const partnerMergeSuggestionSeenByOtherFixture: IPartnerMergeSuggestion = {
  ...partnerMergeSuggestionFixture,
  viewer: { canDecide: false },
};

/** Design 4.9 step 5: the two tax codes differ, so confirming needs a verification note. */
export const partnerMergeSuggestionMismatchFixture: IPartnerMergeSuggestion = {
  ...partnerMergeSuggestionFixture,
  id: 'pms-2',
  first: side(inHoaSenKhac),
  second: side(inHoaSen),
  signals: [EPartnerDuplicateSignal.SimilarName],
  sharesInternalCompany: false,
  origin: EPartnerMergeSuggestionOrigin.UserSuggested,
  createdBy: { id: sessionUserFixture.id, name: sessionUserFixture.name },
  createdAt: '2027-01-12T05:00:00.000Z',
  suggestedKeepId: inHoaSen.id,
  identityMismatches: [EPartnerIdentityField.TaxCode],
};

/** Design 4.9 step 6: only one of the two is marked as Mindra, so they cannot be merged. */
export const partnerMergeSuggestionBlockedFixture: IPartnerMergeSuggestion = {
  ...partnerMergeSuggestionFixture,
  id: 'pms-3',
  first: side(mindraNgoai),
  second: side(mindraNoiBo),
  signals: [EPartnerDuplicateSignal.TaxCode, EPartnerDuplicateSignal.SameName],
  sharesInternalCompany: false,
  origin: EPartnerMergeSuggestionOrigin.SystemScan,
  createdBy: null,
  createdAt: '2027-01-15T17:00:00.000Z',
  suggestedKeepId: mindraNoiBo.id,
  isBlockedByInternalCompany: true,
};

/**
 * A suggestion once an accountant merged it, keeping `keepPartnerId`: the other partner is merged
 * into it, and the one kept takes its roles and names (QT-13.3).
 */
export const toMergedSuggestion = (
  suggestion: IPartnerMergeSuggestion,
  keepPartnerId: string,
  verificationNote: string | null = null,
): IPartnerMergeSuggestion => {
  const keepsFirst = suggestion.first.partner.id === keepPartnerId;
  const [kept, merged] = keepsFirst
    ? [suggestion.first, suggestion.second]
    : [suggestion.second, suggestion.first];
  const keptSide: IPartnerMergeSide = {
    ...kept,
    partner: {
      ...kept.partner,
      aliases: [...kept.partner.aliases, ...merged.ifMerged.aliasesAdded],
      isCustomer: kept.partner.isCustomer || merged.partner.isCustomer,
      isSupplier: kept.partner.isSupplier || merged.partner.isSupplier,
    },
  };
  const mergedSide: IPartnerMergeSide = {
    ...merged,
    partner: {
      ...merged.partner,
      status: EPartnerStatus.Merged,
      mergedInto: codedRef(kept.partner),
    },
  };
  return {
    ...suggestion,
    first: keepsFirst ? keptSide : mergedSide,
    second: keepsFirst ? mergedSide : keptSide,
    status: EPartnerMergeSuggestionStatus.Merged,
    decision: {
      ...decisionBase,
      kept: codedRef(kept.partner),
      merged: codedRef(merged.partner),
      movedVoucherCount: 0,
      verificationNote,
      misaCompanies: [codedRef(hoanLongFixture)],
    },
    viewer: { canDecide: false },
  };
};

/** A suggestion once an accountant rejected it: the pair is remembered (QT-23 d). */
export const toRejectedSuggestion = (
  suggestion: IPartnerMergeSuggestion,
  reason: string,
): IPartnerMergeSuggestion => ({
  ...suggestion,
  status: EPartnerMergeSuggestionStatus.Rejected,
  decision: { ...decisionBase, rejectReason: reason },
  viewer: { canDecide: false },
});

/** UC 4.9 step 7: DT00131 merged into DT00125. */
export const partnerMergeSuggestionMergedFixture: IPartnerMergeSuggestion = {
  ...toMergedSuggestion(partnerMergeSuggestionFixture, vatTuMinhAn.id),
  id: 'pms-4',
};

/** UC 4.9 3a: not the same printing house. */
export const partnerMergeSuggestionRejectedFixture: IPartnerMergeSuggestion = {
  ...toRejectedSuggestion(
    partnerMergeSuggestionMismatchFixture,
    'Hai công ty khác nhau, chỉ trùng tên thương mại',
  ),
  id: 'pms-5',
};

/** QT-13.6 b: closed by the system, DT00131 having been merged into DT00125 meanwhile. */
export const partnerMergeSuggestionClosedBySystemFixture: IPartnerMergeSuggestion = {
  ...partnerMergeSuggestionFixture,
  id: 'pms-6',
  first: side({ ...ctyMinhAn, status: EPartnerStatus.Merged, mergedInto: codedRef(vatTuMinhAn) }),
  second: side(
    designPartner({ id: 'pt-128', code: 'DT00128', name: 'Minh An Hà Nội', taxCode: null }),
  ),
  signals: [EPartnerDuplicateSignal.SimilarName],
  sharesInternalCompany: false,
  origin: EPartnerMergeSuggestionOrigin.SystemScan,
  createdBy: null,
  status: EPartnerMergeSuggestionStatus.Rejected,
  suggestedKeepId: ctyMinhAn.id,
  decision: { ...decisionBase, decidedBy: null, mergedElsewhereInto: codedRef(vatTuMinhAn) },
  viewer: { canDecide: false },
};

/** What `GET /partner-merge-suggestions/:id` finds by id. */
export const partnerMergeSuggestionFixtures: IPartnerMergeSuggestion[] = [
  partnerMergeSuggestionFixture,
  partnerMergeSuggestionMismatchFixture,
  partnerMergeSuggestionBlockedFixture,
  partnerMergeSuggestionMergedFixture,
  partnerMergeSuggestionRejectedFixture,
  partnerMergeSuggestionClosedBySystemFixture,
];

export const toMergeSuggestionSummary = (
  suggestion: IPartnerMergeSuggestion,
): IPartnerMergeSuggestionSummary => {
  const ref = ({ partner }: IPartnerMergeSide) => ({
    ...codedRef(partner),
    status: partner.status,
  });
  return {
    id: suggestion.id,
    first: ref(suggestion.first),
    second: ref(suggestion.second),
    signals: suggestion.signals,
    sharesInternalCompany: suggestion.sharesInternalCompany,
    origin: suggestion.origin,
    createdBy: suggestion.createdBy,
    createdAt: suggestion.createdAt,
    status: suggestion.status,
  };
};

/** The suggestions waiting, oldest first: the list as it opens. */
export const partnerMergeSuggestionPageFixture: IPaginatedResponse<IPartnerMergeSuggestionSummary> =
  {
    items: [
      partnerMergeSuggestionFixture,
      partnerMergeSuggestionMismatchFixture,
      partnerMergeSuggestionBlockedFixture,
    ].map(toMergeSuggestionSummary),
    meta: { page: 1, limit: 20, total: 3, totalPages: 1 },
  };
