import { isMaskedPartnerNumber, normalizePartnerNameKey } from '@finny/shared';

import type { IPartner, IUpdatePartnerInput } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TPartnerFormInput, TPartnerFormValues } from './schemas';

/** `t` of `useTranslation('partner')`. */
type TTranslate = TFunction<'partner'>;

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
