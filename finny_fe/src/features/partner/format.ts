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
