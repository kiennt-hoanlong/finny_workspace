import type {
  ICodedRef,
  IPartner,
  IPartnerMergeSuggestionSummary,
  IUpdatePartnerInput,
} from '@finny/shared';
import type { TFunction } from 'i18next';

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

/** Roles of a partner as the list names them, e.g. "Khách hàng, Nhà cung cấp". */
export const formatPartnerRoles = (
  { isCustomer, isSupplier }: Pick<IPartner, 'isCustomer' | 'isSupplier'>,
  t: TTranslate,
): string =>
  [isCustomer ? t('role.customer') : '', isSupplier ? t('role.supplier') : '']
    .filter(Boolean)
    .join(', ');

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
  kind: partner.kind,
  isCustomer: partner.isCustomer,
  isSupplier: partner.isSupplier,
  taxCode: partner.taxCode ?? '',
  address: partner.address ?? '',
  phone: partner.phone ?? '',
  email: partner.email ?? '',
});

/** The body of an update: every field of the form but the code, which only a code change moves. */
export const toUpdatePartnerInput = ({ code, ...fields }: TPartnerFormInput): IUpdatePartnerInput =>
  fields;
