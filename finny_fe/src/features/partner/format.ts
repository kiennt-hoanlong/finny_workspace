import { EApiErrorCode, isMaskedPartnerNumber, normalizePartnerNameKey } from '@finny/shared';

import { formatVnd, getErrorTextKey, isApiError } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import type {
  ICodedRef,
  IPartner,
  IPartnerCompanyBalance,
  IPartnerMergeSuggestionSummary,
  IPartnerVoucherCount,
  IUpdatePartnerInput,
} from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TErrorTextKey } from '@/lib';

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
 * tiền: 2)". The types of FIN-13 have no label yet: they show as the API names them.
 */
export const formatVoucherCounts = (vouchers: IPartnerVoucherCount[]): string => {
  const total = formatVnNumber(
    vouchers.reduce((sum, { count }) => sum + count, 0),
    0,
  );
  if (vouchers.length === 0) return total;
  const byType = vouchers
    .map(({ voucherType, count }) => `${voucherType}: ${formatVnNumber(count, 0)}`)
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
 * A merge command: "Tạo đề xuất" of design 4.9, then "Xác nhận gộp" or "Không phải một đối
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
  | 'partner:merge.changedByOthers'
  | `common:${TErrorTextKey}`;

type TPartnerMergeErrorKeyByCode = Partial<Record<EApiErrorCode, TPartnerMergeErrorKey>>;

/**
 * The page is out of date: someone decided first, a partner of the pair was merged elsewhere, or
 * the suggestion went with a partner that was deleted (QT-12 c).
 */
const CHANGED_BY_OTHERS: TPartnerMergeErrorKeyByCode = {
  [EApiErrorCode.PartnerMergeSuggestionDecided]: 'partner:merge.changedByOthers',
  [EApiErrorCode.PartnerMerged]: 'partner:merge.changedByOthers',
  [EApiErrorCode.NotFound]: 'partner:merge.changedByOthers',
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
 * Why a merge command failed, as a key of `t`: the merge rules in the words of UC 4.9, the rest in
 * the words the whole app uses (`common:error.*`). `codeMismatch` names the code to type: pass it
 * `{ code }`.
 */
export const getPartnerMergeErrorKey = (
  error: unknown,
  command: TPartnerMergeCommand,
): TPartnerMergeErrorKey => {
  const own = isApiError(error) ? MERGE_ERROR_BY_COMMAND[command][error.code] : undefined;
  if (own) return own;
  const common = getErrorTextKey(error);
  // A merge runs in one transaction, so a refusal with no words of its own changed nothing (4a).
  // Not so after a timeout, or an answer that breaks the contract: the merge may have gone through.
  if (command === 'confirm' && isApiError(error) && common === 'error.unexpected') {
    return 'partner:merge.confirm.failed';
  }
  return `common:${common}`;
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
 * Second line of a partner offered as a likely duplicate on a phone (design 4.2): its tax code
 * and its address, leaving out what the partner does not have.
 */
export const formatPartnerTaxAndAddress = (partner: IPartner, t: TTranslate): string =>
  [partner.taxCode ? t('list.taxCodeValue', { value: partner.taxCode }) : '', partner.address ?? '']
    .filter(Boolean)
    .join(' · ');

/** A saved partner as the form holds it: a field without a value is an empty text box. */
export const toPartnerFormValues = (partner: IPartner): TPartnerFormValues => ({
  code: partner.code,
  name: partner.name,
  shortName: partner.shortName ?? '',
  kind: partner.kind,
  isCustomer: partner.isCustomer,
  isSupplier: partner.isSupplier,
  taxCode: partner.taxCode ?? '',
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
 * The body of an update: every field of the form but the code, which only a code change moves. An
 * individual's tax code comes masked (QT-34 a): left as it came, it is not sent back, so the saved
 * number stays.
 */
export const toUpdatePartnerInput = (
  { code, taxCode, ...fields }: TPartnerFormInput,
  saved: Pick<IPartner, 'taxCode'>,
): IUpdatePartnerInput =>
  taxCode !== null && taxCode === saved.taxCode && isMaskedPartnerNumber(taxCode)
    ? fields
    : { ...fields, taxCode };
