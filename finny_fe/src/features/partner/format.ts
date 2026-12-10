import { EPartnerKind, normalizePartnerNameKey } from '@finny/shared';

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

/** QT-34 a: an individual's number longer than this comes with `*` in place of the rest. */
const MASK_VISIBLE_LENGTH = 4;

/**
 * The mask a number of the partner came with, `null` when it came in full. The form keeps it to
 * tell a number left as it came, which is not sent, from one typed over it.
 */
const getNumberMask = ({ kind }: Pick<IPartner, 'kind'>, value: string | null): string | null =>
  kind === EPartnerKind.Individual && value !== null && value.length > MASK_VISIBLE_LENGTH
    ? value
    : null;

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
  maskedTaxCode: getNumberMask(partner, partner.taxCode),
  identityNo: partner.identityNo ?? '',
  maskedIdentityNo: getNumberMask(partner, partner.identityNo),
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
 * The body of an update: every field of the form but the code, which only a code change moves,
 * and a number left masked, which the backend keeps as it is (QT-34 a).
 */
export const toUpdatePartnerInput = ({
  code,
  taxCode,
  identityNo,
  ...fields
}: TPartnerFormInput): IUpdatePartnerInput => ({
  ...fields,
  ...(taxCode === undefined ? {} : { taxCode }),
  ...(identityNo === undefined ? {} : { identityNo }),
});
