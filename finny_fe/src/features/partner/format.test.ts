import {
  EApiErrorCode,
  EPartnerDuplicateSignal,
  EPartnerKind,
  EPartnerMergeSuggestionOrigin,
  EPartnerSearchMatchField,
  EPartnerStatus,
} from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiContractError, ApiError, NetworkError } from '@/lib';
import {
  foreignPartnerFixture,
  inactiveDuplicateSuggestionFixture,
  individualPartnerFixture,
  internalCompanyFixture,
  partnerFixture,
} from '@/test-utils';

import {
  formatCompanyNames,
  formatPartnerDuplicateSignals,
  formatPartnerDuplicateSummary,
  formatPartnerLabel,
  formatPartnerMergeAliases,
  formatPartnerMergeBasis,
  formatPartnerMergeCandidate,
  formatPartnerMergeOutcome,
  formatPartnerMergeSignals,
  formatPartnerRoles,
  formatPartnerSearchMatch,
  formatPartnerSummary,
  formatVoucherCounts,
  getPartnerMergeErrorText,
  isMergeChangedByOthers,
  toFindPartnerDuplicatesInput,
  toPartnerFormValues,
  toPartnerSupplementInput,
  toUpdatePartnerInput,
} from './format';

import type { ICodedRef, IPartnerSearchMatch } from '@finny/shared';

import type { TPartnerFormInput } from './schemas';

const t = createI18n('vi').getFixedT('vi', 'partner');
const tEn = createI18n('en').getFixedT('en', 'partner');

const hoanLong: ICodedRef = { id: 'c-1', code: 'HL', name: 'Hoàn Long' };

describe('formatPartnerLabel', () => {
  it('writes the code, then the name', () => {
    expect(formatPartnerLabel({ code: 'DT00131', name: 'Cty Minh An' })).toBe(
      'DT00131 Cty Minh An',
    );
  });
});

describe('formatPartnerMergeOutcome', () => {
  const merge = {
    kept: { id: 'pt-125', code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' },
    merged: { id: 'pt-131', code: 'DT00131', name: 'Cty Minh An' },
    movedVoucherCount: 2,
  };
  const mindra: ICodedRef = { id: 'c-2', code: 'MDR', name: 'Mindra' };

  it('tells the merge and reminds of MISA, in the words of UC 4.9 step 7', () => {
    expect(formatPartnerMergeOutcome(merge, [hoanLong, mindra], t)).toEqual({
      merged: 'Đã gộp DT00131 vào DT00125, chuyển 2 chứng từ chưa ghi sổ',
      misaReminder: 'Nhớ gộp bên MISA của Hoàn Long, Mindra: DT00131 vào DT00125',
    });
  });

  it('reminds of nothing when no company is given', () => {
    expect(formatPartnerMergeOutcome(merge, [], t)?.misaReminder).toBeUndefined();
  });

  it.each(['kept', 'merged', 'movedVoucherCount'] as const)(
    'says nothing when the API left out %s',
    (field) => {
      expect(formatPartnerMergeOutcome({ ...merge, [field]: null }, [hoanLong], t)).toBeNull();
    },
  );
});

describe('formatPartnerMergeSignals', () => {
  it('names every signal the pair shared, in the order the API sends them', () => {
    const signals = [EPartnerDuplicateSignal.TaxCode, EPartnerDuplicateSignal.SimilarName];

    expect(formatPartnerMergeSignals({ signals, sharesInternalCompany: false }, tEn)).toBe(
      'Same tax code, Similar name',
    );
    expect(formatPartnerMergeSignals({ signals, sharesInternalCompany: false }, t)).toBe(
      'Trùng mã số thuế, Tên gần giống',
    );
  });

  it('says that the tax code stands for one company of the group (QT-06 c)', () => {
    expect(
      formatPartnerMergeSignals(
        { signals: [EPartnerDuplicateSignal.TaxCode], sharesInternalCompany: true },
        t,
      ),
    ).toBe('Mã số thuế (cùng Pháp nhân tương ứng)');
  });

  it('is blank for a pair without a signal', () => {
    expect(formatPartnerMergeSignals({ signals: [], sharesInternalCompany: false }, t)).toBe('');
  });
});

describe('formatPartnerMergeBasis', () => {
  const origin = EPartnerMergeSuggestionOrigin.UserSuggested;

  it('names the signals, whatever way the suggestion came about', () => {
    const signals = [EPartnerDuplicateSignal.TaxCode];

    expect(formatPartnerMergeBasis({ signals, sharesInternalCompany: false, origin }, t)).toBe(
      'Trùng mã số thuế',
    );
  });

  it('says how the suggestion came about when the pair shares no signal', () => {
    const pair = { signals: [], sharesInternalCompany: false };

    expect(formatPartnerMergeBasis({ ...pair, origin }, tEn)).toBe('Suggested by a user');
    expect(
      formatPartnerMergeBasis(
        { ...pair, origin: EPartnerMergeSuggestionOrigin.CreatedDespiteHint },
        tEn,
      ),
    ).toBe(tEn('merge.origin.CREATED_DESPITE_HINT'));
  });
});

describe('formatVoucherCounts', () => {
  it('gives the total, then the count of each type', () => {
    expect(formatVoucherCounts([{ voucherType: 'chứng từ chi tiền', count: 2 }], t)).toBe(
      '2 (chứng từ chi tiền: 2)',
    );
    expect(
      formatVoucherCounts(
        [
          { voucherType: 'Phiếu chi', count: 1200 },
          { voucherType: null, count: 3 },
        ],
        t,
      ),
    ).toBe('1.203 (Phiếu chi: 1.200, Chưa chọn loại chứng từ: 3)');
  });

  it('is 0 when no voucher moves', () => {
    expect(formatVoucherCounts([], t)).toBe('0');
  });
});

describe('formatPartnerMergeAliases', () => {
  it('lists the names the partner kept takes', () => {
    expect(formatPartnerMergeAliases(['Cty Minh An', 'Minh An'], t)).toBe('Cty Minh An, Minh An');
  });

  it('says none when the merge adds no name', () => {
    expect(formatPartnerMergeAliases([], t)).toBe('Không có');
  });
});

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
  groupIds: ['pg-vt'],
  note: null,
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

describe('formatPartnerMergeCandidate', () => {
  it('joins tax code, roles and status as design 4.9 writes them', () => {
    expect(formatPartnerMergeCandidate(partnerFixture, t)).toBe(
      'Mã số thuế 0101234567 · Nhà cung cấp · Đang dùng',
    );
    expect(
      formatPartnerMergeCandidate(
        { ...partnerFixture, isCustomer: true, status: EPartnerStatus.Inactive },
        tEn,
      ),
    ).toBe('Tax code 0101234567 · Customer, Supplier · Inactive');
  });

  it('leaves out what the partner does not have, but always says its status', () => {
    expect(
      formatPartnerMergeCandidate({ ...partnerFixture, taxCode: null, isSupplier: false }, t),
    ).toBe('Đang dùng');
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

describe('formatPartnerSearchMatch', () => {
  /** A match of a field other than a bank account: the API names no bank for it. */
  const found = (field: EPartnerSearchMatchField, value: string): IPartnerSearchMatch => ({
    field,
    value,
    bankName: null,
  });
  /** A bank account matched, at `bankName`. */
  const account = (value: string, bankName: string | null): IPartnerSearchMatch => ({
    field: EPartnerSearchMatchField.BankAccount,
    value,
    bankName,
  });

  it('says a code found was merged into the partner, or is one it had, as UC 4.1 writes it', () => {
    expect(formatPartnerSearchMatch(found(EPartnerSearchMatchField.MergedCode, 'DT00131'), t)).toBe(
      'DT00131 đã gộp vào đối tác này',
    );
    expect(formatPartnerSearchMatch(found(EPartnerSearchMatchField.OldCode, 'DT00126'), t)).toBe(
      'DT00126 là mã cũ của đối tác này',
    );
    expect(
      formatPartnerSearchMatch(found(EPartnerSearchMatchField.MergedCode, 'DT00131'), tEn),
    ).toBe('DT00131 was merged into this partner');
  });

  it('names the bank of an account found, its number as the API sends it (QT-34 a)', () => {
    expect(formatPartnerSearchMatch(account('0011004567890', 'Vietcombank'), t)).toBe(
      'Khớp số tài khoản 0011004567890 tại Vietcombank',
    );
    expect(formatPartnerSearchMatch(account('*********7890', 'Vietcombank'), t)).toBe(
      'Khớp số tài khoản *********7890 tại Vietcombank',
    );
  });

  it('leaves out "tại …" for an account whose bank has no name', () => {
    expect(formatPartnerSearchMatch(account('0011004567890', null), t)).toBe(
      'Khớp số tài khoản 0011004567890',
    );
    expect(formatPartnerSearchMatch(account('0011004567890', null), tEn)).toBe(
      'Matches account number 0011004567890',
    );
  });

  it('says which ID number, phone or email the search found, each as it came', () => {
    expect(
      formatPartnerSearchMatch(found(EPartnerSearchMatchField.IdentityNo, '********2345'), t),
    ).toBe('Khớp số giấy tờ ********2345');
    expect(
      formatPartnerSearchMatch(found(EPartnerSearchMatchField.Phone, '024 3888 0002'), t),
    ).toBe('Khớp số điện thoại 024 3888 0002');
    expect(
      formatPartnerSearchMatch(found(EPartnerSearchMatchField.Email, 'ketoan@minhan.vn'), t),
    ).toBe('Khớp email ketoan@minhan.vn');
    // React escapes the text it shows; the line itself is not HTML (`&#39;`).
    expect(
      formatPartnerSearchMatch(found(EPartnerSearchMatchField.Email, "o'brien@minhan.vn"), tEn),
    ).toBe("Matches email o'brien@minhan.vn");
  });

  it('has a line for every field the backend may give, in both languages', () => {
    Object.values(EPartnerSearchMatchField).forEach((field) => {
      const match = { field, value: 'DT00131', bankName: 'Vietcombank' };
      expect(formatPartnerSearchMatch(match, t)).not.toContain('list.match');
      expect(formatPartnerSearchMatch(match, tEn)).not.toContain('list.match');
    });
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

describe('formatCompanyNames', () => {
  it('names the companies of a MISA reminder in the order given (QT-25 d)', () => {
    expect(formatCompanyNames([hoanLong, { id: 'c-2', code: 'MD', name: 'Mindra' }])).toBe(
      'Hoàn Long, Mindra',
    );
  });
});

describe('getPartnerMergeErrorText', () => {
  /** A refusal of the API, with the code it sends. */
  const refusal = (code: EApiErrorCode, status = 400) =>
    new ApiError(status, 'Refused', { code, message: 'Refused' });

  it.each([
    [EApiErrorCode.PartnerMergeCodeMismatch, 'partner:merge.confirm.codeMismatch'],
    [EApiErrorCode.PartnerMergeVerificationRequired, 'partner:merge.confirm.verificationRequired'],
    [EApiErrorCode.PartnerMergeBlocked, 'partner:merge.confirm.blocked'],
    [EApiErrorCode.PartnerMergeSuggestionDecided, 'common:error.doneBySomeoneElse'],
    [EApiErrorCode.PartnerMerged, 'common:error.changedSinceRead'],
    [EApiErrorCode.NotFound, 'common:error.changedSinceRead'],
  ])('words %s in the terms of UC 4.9 when a merge is refused', (code, key) => {
    expect(getPartnerMergeErrorText(refusal(code), 'confirm', true).key).toBe(key);
  });

  it.each([
    [EApiErrorCode.PartnerMergeCodeMismatch, 'common:error.changedSinceRead'],
    [EApiErrorCode.PartnerMergeVerificationRequired, 'common:error.changedSinceRead'],
    [EApiErrorCode.PartnerMergeBlocked, 'partner:merge.confirm.blocked'],
    [EApiErrorCode.PartnerMergeSuggestionDecided, 'common:error.doneBySomeoneElse'],
  ])('asks for nothing the card does not show yet after %s (3b, 3c)', (code, key) => {
    expect(getPartnerMergeErrorText(refusal(code), 'confirm').key).toBe(key);
  });

  it.each([
    [EApiErrorCode.PartnerMergeSamePartner, 'partner:merge.suggest.samePartner'],
    [EApiErrorCode.PartnerIsWalkIn, 'partner:merge.suggest.walkIn'],
  ])('words %s in the terms of UC 4.9 when a pair is refused (1a, 1e)', (code, key) => {
    expect(getPartnerMergeErrorText(refusal(code), 'create').key).toBe(key);
  });

  it.each([
    // MSG-CHUNG-04: the second of two people who decide the same pair.
    [EApiErrorCode.PartnerMergeSuggestionDecided, 'common:error.doneBySomeoneElse'],
    [EApiErrorCode.PartnerMerged, 'common:error.changedSinceRead'],
    [EApiErrorCode.NotFound, 'common:error.changedSinceRead'],
  ])('says what someone else did when a rejection meets %s', (code, key) => {
    expect(getPartnerMergeErrorText(refusal(code), 'reject').key).toBe(key);
  });

  it('gives the code to look an unexpected failure up by, until a merge is known undone (4a)', () => {
    const failure = new ApiError(500, 'Boom', {
      code: EApiErrorCode.Internal,
      message: 'Boom',
      requestId: 'req-4f2a',
    });
    const withCode = { key: 'common:error.unexpectedWithCode', code: 'req-4f2a' };

    expect(getPartnerMergeErrorText(failure, 'reject')).toEqual(withCode);
    expect(getPartnerMergeErrorText(failure, 'create')).toEqual(withCode);
    expect(getPartnerMergeErrorText(failure, 'confirm')).toEqual(withCode);
    expect(getPartnerMergeErrorText(failure, 'confirm', true)).toEqual({
      key: 'partner:merge.confirm.failed',
    });
  });

  it('says nothing changed only when the API refused a merge with no words of its own (4a)', () => {
    expect(
      getPartnerMergeErrorText(refusal(EApiErrorCode.Internal, 500), 'confirm', true).key,
    ).toBe('partner:merge.confirm.failed');
    expect(
      getPartnerMergeErrorText(refusal(EApiErrorCode.PartnerMergeSamePartner), 'confirm', true).key,
    ).toBe('partner:merge.confirm.failed');
    expect(
      getPartnerMergeErrorText(refusal(EApiErrorCode.PartnerMergeBlocked), 'confirm', true).key,
    ).toBe('partner:merge.confirm.blocked');
    expect(getPartnerMergeErrorText(refusal(EApiErrorCode.Internal, 500), 'reject', true).key).toBe(
      'common:error.unexpected',
    );
  });

  it.each([
    ['a gateway that gave up', new ApiError(504, 'Gateway Timeout'), 'common:error.timeout'],
    ['a server that is down', new ApiError(503, 'Service Unavailable'), 'common:error.unavailable'],
    [
      'a request that took too long',
      new DOMException('The request took too long', 'TimeoutError'),
      'common:error.timeout',
    ],
    // The answer came, 2xx, in a shape the page does not know.
    [
      'an answer nobody can read',
      new ApiContractError(new Error('Bad shape')),
      'common:error.unexpected',
    ],
  ])(
    'does not say nothing changed after %s: the merge may still go through',
    (_case, error, key) => {
      expect(getPartnerMergeErrorText(error, 'confirm', true).key).toBe(key);
    },
  );

  it('words the failures every page meets as the whole app does', () => {
    expect(
      getPartnerMergeErrorText(refusal(EApiErrorCode.PermissionDenied, 403), 'confirm').key,
    ).toBe('common:error.forbidden');
    expect(getPartnerMergeErrorText(refusal(EApiErrorCode.Forbidden, 403), 'reject').key).toBe(
      'common:error.forbidden',
    );
    expect(getPartnerMergeErrorText(new NetworkError(), 'reject').key).toBe('common:error.network');
  });

  it.each([
    [EApiErrorCode.PartnerMergeSamePartner, 'partner:merge.suggest.samePartner'],
    [EApiErrorCode.PartnerMergeSuggestionDecided, 'common:error.doneBySomeoneElse'],
    [EApiErrorCode.PartnerMerged, 'common:error.changedSinceRead'],
    [EApiErrorCode.NotFound, 'common:error.changedSinceRead'],
  ])('words %s in the terms of UC 4.9 when a suggestion is refused', (code, key) => {
    expect(getPartnerMergeErrorText(refusal(code), 'create').key).toBe(key);
  });

  it('words the other failures of a suggestion as the whole app does, 4a included', () => {
    // Nothing is merged yet: the words of 4a are the merge's own.
    expect(getPartnerMergeErrorText(refusal(EApiErrorCode.Internal, 500), 'create').key).toBe(
      'common:error.unexpected',
    );
    expect(getPartnerMergeErrorText(refusal(EApiErrorCode.Forbidden, 403), 'create').key).toBe(
      'common:error.forbidden',
    );
    expect(getPartnerMergeErrorText(new ApiError(504, 'Gateway Timeout'), 'create').key).toBe(
      'common:error.timeout',
    );
    expect(getPartnerMergeErrorText(new NetworkError(), 'create').key).toBe('common:error.network');
  });

  it('keeps the rules of a merge to the merge', () => {
    // A rejection is not checked against them: a refusal that names one is unexpected.
    expect(getPartnerMergeErrorText(refusal(EApiErrorCode.PartnerMergeBlocked), 'reject').key).toBe(
      'common:error.unexpected',
    );
    expect(getPartnerMergeErrorText(refusal(EApiErrorCode.PartnerMergeBlocked), 'create').key).toBe(
      'common:error.unexpected',
    );
    expect(
      getPartnerMergeErrorText(refusal(EApiErrorCode.PartnerMergeSamePartner), 'reject').key,
    ).toBe('common:error.unexpected');
  });

  it('gives keys the locales hold, in both languages', () => {
    expect(
      tEn(getPartnerMergeErrorText(refusal(EApiErrorCode.Internal, 500), 'confirm', true).key),
    ).toBe('The merge failed and nothing changed. Try again');
    expect(
      t(
        getPartnerMergeErrorText(refusal(EApiErrorCode.PartnerMergeCodeMismatch), 'confirm', true)
          .key,
        { code: 'DT00131' },
      ),
    ).toBe('Mã vừa gõ khác mã đối tác bị gộp. Hãy gõ đúng mã DT00131');
    expect(t(getPartnerMergeErrorText(refusal(EApiErrorCode.Forbidden, 403), 'reject').key)).toBe(
      'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    );
    expect(
      t(getPartnerMergeErrorText(refusal(EApiErrorCode.PartnerMergeSamePartner), 'create').key),
    ).toBe('Hai đối tác trùng nhau. Hãy chọn một đối tác khác');
    expect(
      tEn(getPartnerMergeErrorText(refusal(EApiErrorCode.PartnerMerged, 409), 'create').key),
    ).toBe('Someone else changed this data. Reload the page');
  });
});

describe('isMergeChangedByOthers', () => {
  it.each([
    [EApiErrorCode.PartnerMergeSuggestionDecided, true],
    [EApiErrorCode.PartnerMerged, true],
    [EApiErrorCode.NotFound, true],
    [EApiErrorCode.PartnerMergeCodeMismatch, false],
    [EApiErrorCode.Internal, false],
  ])('knows whether %s tells what someone else did first', (code, isTheirs) => {
    expect(isMergeChangedByOthers(new ApiError(409, 'Refused', { code, message: 'Refused' }))).toBe(
      isTheirs,
    );
  });

  it('blames nobody for a lost connection', () => {
    expect(isMergeChangedByOthers(new NetworkError())).toBe(false);
  });
});

describe('toPartnerSupplementInput', () => {
  /** An organization in Vietnam saved without a tax code or an address. */
  const lacking = { ...partnerFixture, taxCode: null, address: null };
  const typed = { taxCode: '0101234567', address: '12 Lang Ha, Dong Da, Ha Noi' };

  it('fills in the tax code and the address the partner lacks, and nothing else (QT-22 c)', () => {
    expect(toPartnerSupplementInput(lacking, typed)).toStrictEqual(typed);
  });

  it('asks only for what the partner lacks', () => {
    expect(
      toPartnerSupplementInput({ ...lacking, address: '5 Kim Ma, Ba Dinh, Ha Noi' }, typed),
    ).toStrictEqual({ taxCode: '0101234567' });
    expect(toPartnerSupplementInput({ ...lacking, taxCode: '0109876543' }, typed)).toStrictEqual({
      address: '12 Lang Ha, Dong Da, Ha Noi',
    });
    // A person's tax code comes masked: the partner has one, so it is never asked.
    expect(
      toPartnerSupplementInput({ ...individualPartnerFixture, address: null }, typed),
    ).toStrictEqual({ address: '12 Lang Ha, Dong Da, Ha Noi' });
  });

  it('asks nothing of a partner that has both, or when the form typed neither', () => {
    expect(
      toPartnerSupplementInput({ ...partnerFixture, address: '5 Kim Ma, Ba Dinh, Ha Noi' }, typed),
    ).toStrictEqual({});
    expect(toPartnerSupplementInput(lacking, { taxCode: null, address: null })).toStrictEqual({});
  });

  it.each([
    {
      partner: 'an organization in Vietnam',
      kind: EPartnerKind.Organization,
      isForeign: false,
      taxCode: '0101234567-001',
    },
    {
      partner: 'an individual in Vietnam',
      kind: EPartnerKind.Individual,
      isForeign: false,
      taxCode: '001090012345',
    },
    {
      partner: 'a foreign partner',
      kind: EPartnerKind.Organization,
      isForeign: true,
      taxCode: 'GB 123/456',
    },
  ])('takes $taxCode, which fits $partner (QT-04)', ({ kind, isForeign, taxCode }) => {
    expect(
      toPartnerSupplementInput({ ...lacking, kind, isForeign }, { taxCode, address: null }),
    ).toStrictEqual({ taxCode });
  });

  it('leaves out a tax code the kind of the partner refuses, and still fills the address', () => {
    expect(
      toPartnerSupplementInput(
        { ...lacking, kind: EPartnerKind.Individual },
        { ...typed, taxCode: '0101234567-001' },
      ),
    ).toStrictEqual({ address: '12 Lang Ha, Dong Da, Ha Noi' });
    expect(
      toPartnerSupplementInput(lacking, { taxCode: 'GB 123/456', address: null }),
    ).toStrictEqual({});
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

  it('holds the groups of the partner with their names, and its note', () => {
    expect(toPartnerFormValues({ ...partnerFixture, note: 'Chỉ nhận chuyển khoản' })).toMatchObject(
      { groups: partnerFixture.groups, note: 'Chỉ nhận chuyển khoản' },
    );
    expect(toPartnerFormValues(individualPartnerFixture)).toMatchObject({ groups: [], note: '' });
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
      groupIds: ['pg-vt'],
      note: null,
      expectedUpdatedAt: individualPartnerFixture.updatedAt,
    });
  });

  it('leaves out a text whose line breaks the box could not show, until it is changed', () => {
    const imported = {
      ...individualPartnerFixture,
      name: 'Nguyễn Văn An',
      address: '12 Láng Hạ\r\nĐống Đa\n\n Hà Nội',
      note: 'Chỉ nhận\nchuyển khoản',
    };
    const { address, note } = toPartnerFormValues(imported);
    expect({ address, note }).toEqual({
      address: '12 Láng Hạ Đống Đa Hà Nội',
      note: 'Chỉ nhận chuyển khoản',
    });

    const untouched = { ...UNTOUCHED_INDIVIDUAL_INPUT, address, note };
    expect(toUpdatePartnerInput(untouched, imported)).toMatchObject({
      name: 'Nguyễn Văn An',
      address: undefined,
      note: undefined,
    });
    expect(
      toUpdatePartnerInput({ ...untouched, address: null, note: `${note}.` }, imported),
    ).toMatchObject({ address: null, note: 'Chỉ nhận chuyển khoản.' });
  });

  it('names the version of the partner the form was filled from (expectedUpdatedAt)', () => {
    const filledFrom = { ...partnerFixture, updatedAt: '2026-03-04T05:06:07.000Z' };

    expect(toUpdatePartnerInput(UNTOUCHED_INDIVIDUAL_INPUT, filledFrom)).toMatchObject({
      expectedUpdatedAt: '2026-03-04T05:06:07.000Z',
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
