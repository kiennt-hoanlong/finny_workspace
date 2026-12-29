import {
  EApiErrorCode,
  EPartnerSearchMatchField,
  isMaskedPartnerNumber,
  normalizePartnerNameKey,
  partnerTaxCodeProblem,
} from '@finny/shared';

import { formatVnd, getErrorTextKey, getErrorTextWithCode, isApiError } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import type {
  EPartnerDuplicateSignal,
  ICodedRef,
  IFindPartnerDuplicatesInput,
  IPartner,
  IPartnerCompanyBalance,
  IPartnerDuplicateSuggestion,
  IPartnerMergeSuggestionSummary,
  IPartnerSearchMatch,
  IPartnerVoucherCount,
  IPartnerWithSavedAlias,
  IUpdatePartnerInput,
} from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IErrorText } from '@/lib';

import type { TPartnerFormInput, TPartnerFormValues } from './schemas';

/** `t` of `useTranslation('partner')`. */
type TTranslate = TFunction<'partner'>;

/** A partner named by its code, then its name, as the merge pages name it: "DT00131 Cty Minh An". */
export const formatPartnerLabel = ({ code, name }: Pick<ICodedRef, 'code' | 'name'>): string =>
  `${code} ${name}`;

/**
 * "Căn cứ" of a merge suggestion: the duplicate signals the pair shared, strongest first as the API
 * sends them, "Trùng mã số thuế, Tên gần giống". A pair a user put together may share none; the way
 * the suggestion came about stands in for them then, "Người dùng đề xuất".
 */
export const formatPartnerMergeBasis = (
  { signals, origin }: Pick<IPartnerMergeSuggestionSummary, 'signals' | 'origin'>,
  t: TTranslate,
): string =>
  signals.length > 0
    ? signals.map((signal) => t(`merge.signal.${signal}`)).join(', ')
    : t(`merge.basisByOrigin.${origin}`);

/**
 * Label of a line of "Công nợ hiện tại" on the compare page: the company the balance is at,
 * "Công nợ hiện tại tại Hoàn Long". `null`: the line of the companies where the user holds no
 * role, which the API does not name.
 */
export const formatPartnerBalanceLabel = (companyName: string | null, t: TTranslate): string =>
  companyName === null
    ? t('merge.compare.balance')
    : t('merge.compare.balanceAt', { company: companyName });

/** An amount or a count to show: neither hidden (`null`) nor nothing (0). */
const isOpen = (value: number | null): value is number => value !== null && value !== 0;

/**
 * Value of a line of "Công nợ hiện tại" (QT-11.1 b, c): what is open there, "Phải thu 15.000.000 đ ·
 * 2 chứng từ chưa ghi sổ". At a company where the user is no accountant the API hides the figures,
 * so the line only says something is open; the companies where they hold no role share one line.
 */
export const formatPartnerBalanceValue = (
  { company, receivable, payable, unpostedVoucherCount }: IPartnerCompanyBalance,
  t: TTranslate,
): string => {
  if (company === null) return t('merge.compare.balanceElsewhere');
  if (receivable === null && payable === null && unpostedVoucherCount === null) {
    return t('merge.compare.balanceHidden', { company: company.name });
  }
  const parts = [
    isOpen(receivable) ? t('merge.compare.receivable', { amount: formatVnd(receivable, t) }) : '',
    isOpen(payable) ? t('merge.compare.payable', { amount: formatVnd(payable, t) }) : '',
    isOpen(unpostedVoucherCount)
      ? t('merge.compare.unpostedVouchers', {
          count: unpostedVoucherCount,
          total: formatVnNumber(unpostedVoucherCount, 0),
        })
      : '',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : t('merge.compare.nothing');
};

/**
 * "Chứng từ chưa ghi sổ sẽ chuyển": how many in all, then how many of each type, "2 (chứng từ chi
 * tiền: 2)". A type shows under the name its catalogue gives it; drafts may have none yet.
 */
export const formatVoucherCounts = (vouchers: IPartnerVoucherCount[], t: TTranslate): string => {
  const total = formatVnNumber(
    vouchers.reduce((sum, { count }) => sum + count, 0),
    0,
  );
  if (vouchers.length === 0) return total;
  const byType = vouchers
    .map(
      ({ voucherType, count }) =>
        `${voucherType ?? t('merge.impact.noVoucherType')}: ${formatVnNumber(count, 0)}`,
    )
    .join(', ');
  return `${total} (${byType})`;
};

/** The names a merge adds to the partner kept as other names, "Cty Minh An"; "Không có" if none. */
export const formatPartnerMergeAliases = (aliases: string[], t: TTranslate): string =>
  aliases.length > 0 ? aliases.join(', ') : t('merge.compare.nothing');

/** Our companies by name, as a MISA reminder lists them: "Hoàn Long, Mindra" (QT-25 d). */
export const formatCompanyNames = (companies: Pick<ICodedRef, 'name'>[]): string =>
  companies.map(({ name }) => name).join(', ');

/**
 * A merge command: "Thêm đề xuất" of design 4.9, then "Xác nhận gộp" or "Không phải một đối
 * tượng" of the compare page.
 */
export type TPartnerMergeCommand = 'create' | 'confirm' | 'reject';

/** What to tell the user about a merge command that failed. */
export type TPartnerMergeErrorKey =
  | 'partner:merge.suggest.samePartner'
  | 'partner:merge.confirm.codeMismatch'
  | 'partner:merge.confirm.verificationRequired'
  | 'partner:merge.confirm.blocked'
  | 'partner:merge.confirm.failed'
  | `common:${IErrorText['key']}`;

/** The key of `t`, and the code to look an unexpected failure up by, which the sentence names. */
interface IPartnerMergeErrorText {
  key: TPartnerMergeErrorKey;
  code?: string;
}

type TPartnerMergeErrorKeyByCode = Partial<Record<EApiErrorCode, TPartnerMergeErrorKey>>;

/**
 * The page is out of date: someone decided first (MSG-CHUNG-04), a partner of the pair was merged
 * elsewhere, or the suggestion went with a partner that was deleted (QT-12 c).
 */
const CHANGED_BY_OTHERS: TPartnerMergeErrorKeyByCode = {
  [EApiErrorCode.PartnerMergeSuggestionDecided]: 'common:error.doneBySomeoneElse',
  [EApiErrorCode.PartnerMerged]: 'common:error.changedSinceRead',
  [EApiErrorCode.NotFound]: 'common:error.changedSinceRead',
};

/**
 * The rules of UC 4.9 the server checks a command against, in the words of exceptions 1a and 2c
 * to 3c. A pair a user puts together may be one partner twice (1a).
 */
const MERGE_ERROR_BY_COMMAND: Record<TPartnerMergeCommand, TPartnerMergeErrorKeyByCode> = {
  create: {
    ...CHANGED_BY_OTHERS,
    [EApiErrorCode.PartnerMergeSamePartner]: 'partner:merge.suggest.samePartner',
  },
  confirm: {
    ...CHANGED_BY_OTHERS,
    [EApiErrorCode.PartnerMergeCodeMismatch]: 'partner:merge.confirm.codeMismatch',
    [EApiErrorCode.PartnerMergeVerificationRequired]: 'partner:merge.confirm.verificationRequired',
    [EApiErrorCode.PartnerMergeBlocked]: 'partner:merge.confirm.blocked',
  },
  reject: CHANGED_BY_OTHERS,
};

/**
 * Why a merge command failed: the merge rules in the words of UC 4.9, the rest in the words the
 * whole app uses (`common:error.*`). `codeMismatch` comes without its `code`, the partner code to
 * type, which the page knows.
 */
export const getPartnerMergeErrorText = (
  error: unknown,
  command: TPartnerMergeCommand,
): IPartnerMergeErrorText => {
  const own = isApiError(error) ? MERGE_ERROR_BY_COMMAND[command][error.code] : undefined;
  if (own) return { key: own };
  // A merge runs in one transaction, so a refusal with no words of its own changed nothing (4a).
  // Not so after a timeout, or an answer that breaks the contract: the merge may have gone through.
  if (command === 'confirm' && isApiError(error) && getErrorTextKey(error) === 'error.unexpected') {
    return { key: 'partner:merge.confirm.failed' };
  }
  const { key, code } = getErrorTextWithCode(error);
  return { key: `common:${key}`, code };
};

/** Roles of a partner as the list names them, e.g. "Khách hàng, Nhà cung cấp". */
export const formatPartnerRoles = (
  { isCustomer, isSupplier }: Pick<IPartner, 'isCustomer' | 'isSupplier'>,
  t: TTranslate,
): string =>
  [isCustomer ? t('role.customer') : '', isSupplier ? t('role.supplier') : '']
    .filter(Boolean)
    .join(', ');

/**
 * Second line of the partner picked as the other half of a merge (design 4.9): its tax code, its
 * roles and its status, "Mã số thuế 0101234567 · Nhà cung cấp · Đang dùng", leaving out what the
 * partner does not have.
 */
export const formatPartnerMergeCandidate = (
  partner: Pick<IPartner, 'taxCode' | 'isCustomer' | 'isSupplier' | 'status'>,
  t: TTranslate,
): string =>
  [
    partner.taxCode ? t('merge.suggest.taxCodeValue', { value: partner.taxCode }) : '',
    formatPartnerRoles(partner, t),
    t(`status.${partner.status}`),
  ]
    .filter(Boolean)
    .join(' · ');

/**
 * Second line of a partner on a phone (Figma 191:1125): tax code, roles and phone, leaving out
 * what the partner does not have.
 */
export const formatPartnerSummary = (partner: IPartner, t: TTranslate): string =>
  [
    partner.taxCode ? t('list.taxCodeValue', { value: partner.taxCode }) : '',
    formatPartnerRoles(partner, t),
    partner.phone ?? '',
  ]
    .filter(Boolean)
    .join(' · ');

/**
 * A line under a partner the search found by something the list does not show (UC 4.1 bước 3,
 * 3b, 3c), e.g. "DT00131 đã gộp vào đối tác này", "Khớp số tài khoản 0011004567890 tại
 * Vietcombank". The value shows as the API sends it: a person's numbers come masked (QT-34 a).
 * An account whose bank has no name drops "tại …".
 */
export const formatPartnerSearchMatch = (
  { field, value, bankName }: IPartnerSearchMatch,
  t: TTranslate,
): string =>
  field === EPartnerSearchMatchField.BankAccount && bankName === null
    ? t('list.matchAccountNoBank', { value })
    : t(`list.match.${field}`, { value, bankName });

/** "Khớp theo" of a partner offered as a likely duplicate (QT-21 d), e.g. "Mã số thuế, Tên". */
export const formatPartnerDuplicateSignals = (
  signals: readonly EPartnerDuplicateSignal[],
  t: TTranslate,
): string => signals.map((signal) => t(`duplicate.signal.${signal}`)).join(', ');

/**
 * Second line of a partner offered as a likely duplicate on a phone (design 4.2): its tax code,
 * when it has one, and what it matched on, e.g. "MST 0101234567 · khớp theo Mã số thuế, Tên".
 */
export const formatPartnerDuplicateSummary = (
  { partner, signals }: IPartnerDuplicateSuggestion,
  t: TTranslate,
): string =>
  [
    partner.taxCode ? t('list.taxCodeValue', { value: partner.taxCode }) : '',
    t('duplicate.matchedOn', { signals: formatPartnerDuplicateSignals(signals, t) }),
  ]
    .filter(Boolean)
    .join(' · ');

/**
 * Body of the search for likely duplicates (QT-21 a): the boxes of the form it compares, as typed,
 * the numbers in full (QT-34 c). Nothing else: the backend refuses a key it does not know.
 */
export const toFindPartnerDuplicatesInput = ({
  name,
  kind,
  taxCode,
  identityNo,
  phone,
  email,
}: TPartnerFormInput): IFindPartnerDuplicatesInput => ({
  name,
  kind,
  taxCode,
  identityNo,
  phone,
  email,
});

/**
 * A saved partner as the form holds it: a field without a value is an empty text box. The
 * numbers of an individual stay masked (QT-34 a): nothing is revealed to fill the form.
 */
export const toPartnerFormValues = (partner: IPartner): TPartnerFormValues => ({
  code: partner.code,
  name: partner.name,
  shortName: partner.shortName ?? '',
  kind: partner.kind,
  isCustomer: partner.isCustomer,
  isSupplier: partner.isSupplier,
  isForeign: partner.isForeign,
  taxCode: partner.taxCode ?? '',
  identityNo: partner.identityNo ?? '',
  isInternal: partner.internalCompany !== null,
  internalCompanyId: partner.internalCompany?.id ?? '',
  savedInternalCompany: partner.internalCompany,
  address: partner.address ?? '',
  phone: partner.phone ?? '',
  email: partner.email ?? '',
  contactName: partner.contactName ?? '',
  // A term of 0 days shows as 0: only a partner with no term has an empty box.
  receivableCreditDays: partner.receivableCreditDays?.toString() ?? '',
  payableCreditDays: partner.payableCreditDays?.toString() ?? '',
});

/**
 * Whether `typed` would be a new name for the partner: neither its name nor one of its other
 * names, compared as the backend compares them (case and spaces ignored).
 */
export const isNewPartnerName = (
  { name, aliases }: Pick<IPartner, 'name' | 'aliases'>,
  typed: string,
): boolean => {
  const key = normalizePartnerNameKey(typed);
  return [name, ...aliases].every((known) => normalizePartnerNameKey(known) !== key);
};

/**
 * What "Dùng đối tác này" did, wherever it is offered (QT-22 b): the partner used, and the name kept
 * for it. `savedAlias` is `null` when the partner went by the name already.
 */
export const formatUsedPartner = (
  { code, savedAlias }: Pick<IPartnerWithSavedAlias, 'code' | 'savedAlias'>,
  t: TTranslate,
): string =>
  savedAlias === null
    ? t('duplicate.used', { code })
    : t('duplicate.usedWithAlias', { code, name: savedAlias });

/** What "Bổ sung" of QT-22 c fills in: the tax code, the address, or both. */
export type TPartnerSupplementInput = Pick<IUpdatePartnerInput, 'taxCode' | 'address'>;

/**
 * "Bổ sung thông tin còn thiếu?" (QT-22 c): what the form typed that the partner used still lacks,
 * the body of "Bổ sung" without its version. Empty: there is nothing to ask. A tax code that does
 * not fit the kind and the country of that partner (QT-04) is left out: the backend would refuse it.
 */
export const toPartnerSupplementInput = (
  partner: Pick<IPartner, 'kind' | 'isForeign' | 'taxCode' | 'address'>,
  typed: Pick<TPartnerFormInput, 'taxCode' | 'address'>,
): TPartnerSupplementInput => {
  const { kind, isForeign } = partner;
  const fillsTaxCode =
    partner.taxCode === null &&
    typed.taxCode !== null &&
    partnerTaxCodeProblem({ kind, isForeign, taxCode: typed.taxCode }) === null;
  const fillsAddress = partner.address === null && typed.address !== null;
  return {
    ...(fillsTaxCode ? { taxCode: typed.taxCode } : {}),
    ...(fillsAddress ? { address: typed.address } : {}),
  };
};

/** Whether a number box still holds the mask its saved number came with (QT-34 a). */
const isKeptMask = (typed: string | null, saved: string | null): boolean =>
  typed !== null && typed === saved && isMaskedPartnerNumber(typed);

/**
 * The body of an update: every field of the form but the code, which only a code change moves.
 * `filledFrom` is the partner the form was filled from. An individual's numbers came masked from
 * it (QT-34 a): left as they came, they are not sent back, so the saved numbers stay. Its
 * `updatedAt` is the version the save is checked against: someone else's save since then is
 * refused, and nothing is saved ("Hai người sửa cùng lúc").
 */
export const toUpdatePartnerInput = (
  { code, taxCode, identityNo, ...fields }: TPartnerFormInput,
  filledFrom: Pick<IPartner, 'taxCode' | 'identityNo' | 'updatedAt'>,
): IUpdatePartnerInput => ({
  ...fields,
  ...(isKeptMask(taxCode, filledFrom.taxCode) ? {} : { taxCode }),
  ...(isKeptMask(identityNo, filledFrom.identityNo) ? {} : { identityNo }),
  expectedUpdatedAt: filledFrom.updatedAt,
});
