import { EPartnerKind } from '@finny/shared';

import { formatPartnerLabel } from './format';

import type { IPartner } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IPartnerField } from './types';

type TTranslate = TFunction<'partner'>;

/** How a number of the partner shows: as it comes, unless the page offers "Hiện" by it (QT-34). */
type TComposeNumber = (label: string, number: string | null) => IPartnerField;

const composeText: TComposeNumber = (label, value) => ({ label, value });

/**
 * The two default credit terms (table 4.2) as UC 4.3 writes them: "Phải thu: trống · Phải trả: 45".
 * No term is not 0 days, so it reads "trống".
 */
const formatCreditDays = (partner: IPartner, t: TTranslate): string => {
  const formatTerm = (days: number | null): string =>
    days === null ? t('detail.noCreditTerm') : String(days);
  return t('detail.creditDays', {
    receivable: formatTerm(partner.receivableCreditDays),
    payable: formatTerm(partner.payableCreditDays),
  });
};

/**
 * The fields of table 4.2 in the order of design 4.3 (Figma 736:305866), which "Thông tin chung" and
 * the snapshot of a merge both start with.
 */
export const composePartnerFields = (
  partner: IPartner,
  t: TTranslate,
  composeNumber: TComposeNumber = composeText,
): IPartnerField[] => {
  const formatYesNo = (value: boolean): string => t(value ? 'detail.yes' : 'detail.no');

  return [
    { label: t('field.code'), value: partner.code },
    { label: t('field.name'), value: partner.name },
    { label: t('field.shortName'), value: partner.shortName },
    { label: t('field.kind'), value: t(`kind.${partner.kind}`) },
    { label: t('field.isForeign'), value: formatYesNo(partner.isForeign) },
    composeNumber(t('field.taxCode'), partner.taxCode),
    { label: t('form.isCustomer'), value: formatYesNo(partner.isCustomer) },
    { label: t('form.isSupplier'), value: formatYesNo(partner.isSupplier) },
    { label: t('field.internalCompany'), value: partner.internalCompany?.name ?? t('detail.no') },
    { label: t('field.address'), value: partner.address },
    { label: t('field.email'), value: partner.email },
    { label: t('field.phone'), value: partner.phone },
    { label: t('field.contactName'), value: partner.contactName },
    { label: t('field.creditDays'), value: formatCreditDays(partner, t) },
    {
      label: t('field.groups'),
      value: partner.groups.length > 0 ? partner.groups.map(formatPartnerLabel).join(', ') : null,
    },
    { label: t('field.note'), value: partner.note },
  ];
};

/**
 * The ID numbers, last: the one of a person, which an organization has no field for, then those a
 * merge brought, once there is one (QT-13.3 f).
 */
export const composeIdentityFields = (
  { kind, identityNo, otherIdentityNos }: IPartner,
  t: TTranslate,
  composeNumber: TComposeNumber = composeText,
): IPartnerField[] => [
  ...(kind === EPartnerKind.Individual ? [composeNumber(t('field.identityNo'), identityNo)] : []),
  ...(otherIdentityNos.length > 0
    ? [composeNumber(t('field.otherIdentityNos'), otherIdentityNos.join(', '))]
    : []),
];
