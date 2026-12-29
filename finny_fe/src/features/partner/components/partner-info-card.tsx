import { useRef, useState } from 'react';

import { EAuditModule, EPartnerKind, EPartnerStatus, EPermissionAction } from '@finny/shared';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { formatVnDateTime } from '@/lib';

import { formatPartnerLabel } from '../format';
import { PartnerFieldList } from './partner-field-list';
import styles from './partner-info-card.module.css';
import { PartnerOldCodes } from './partner-old-codes';
import { PartnerPersonNumber } from './partner-person-number';
import { PartnerSectionCard } from './partner-section-card';
import { PartnerSource } from './partner-source';
import { RemovePartnerOldCodeDialog } from './remove-partner-old-code-dialog';

import type { IPartner } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IPartnerNumberReveal } from '../use-partner-number-reveal';
import type { IPartnerField } from './partner-field-list';

interface IPartnerInfoCardProps {
  partner: IPartner;
  /** "Hiện" of the page: the numbers of a person come masked (QT-34). */
  reveal: IPartnerNumberReveal;
}

/**
 * The two default credit terms (table 4.2) as UC 4.3 writes them: "Phải thu: trống · Phải trả: 45".
 * No term is not 0 days, so it reads "trống".
 */
const formatCreditDays = (partner: IPartner, t: TFunction<'partner'>): string => {
  const formatTerm = (days: number | null): string =>
    days === null ? t('detail.noCreditTerm') : String(days);
  return t('detail.creditDays', {
    receivable: formatTerm(partner.receivableCreditDays),
    payable: formatTerm(partner.payableCreditDays),
  });
};

/**
 * Card "Thông tin chung" of design 4.3 (Figma 736:305866): every field of table 4.2 in the order
 * drawn, then where the partner and its old codes come from (UC 4.3 step 1), laid out by
 * `PartnerFieldList`. A missing value reads "—". The ID number is a field of a person only; the ID
 * numbers a merge brought show once there is one (QT-13.3 f). "Xóa" by the code of an Excel row
 * shows to the holders of the Update cell (step 7); a merged partner only reads (1a).
 */
export const PartnerInfoCard = ({ partner, reveal }: IPartnerInfoCardProps) => {
  const { t } = useTranslation('partner');
  const canUpdate = useWritePermission(EAuditModule.Fin03, EPermissionAction.Update);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [removingCode, setRemovingCode] = useState<string | null>(null);
  const canRemoveCodes = canUpdate && partner.status !== EPartnerStatus.Merged;
  const numbers = reveal.shown ?? partner;
  const isPerson = partner.kind === EPartnerKind.Individual;

  // The button pressed went with the code. Once the dialog has closed, the title of the card takes
  // the focus instead of the page.
  const handleCodeRemoved = (): void => {
    flushSync(() => setRemovingCode(null));
    titleRef.current?.focus();
  };

  const formatYesNo = (value: boolean): string => t(value ? 'detail.yes' : 'detail.no');
  const composeNumber = (label: string, number: string | null): IPartnerField => ({
    label,
    value: number && <PartnerPersonNumber field={label} number={number} reveal={reveal} />,
  });
  const fields: IPartnerField[] = [
    { label: t('field.code'), value: partner.code },
    { label: t('field.name'), value: partner.name },
    { label: t('field.shortName'), value: partner.shortName },
    { label: t('field.kind'), value: t(`kind.${partner.kind}`) },
    { label: t('field.isForeign'), value: formatYesNo(partner.isForeign) },
    composeNumber(t('field.taxCode'), numbers.taxCode),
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
    {
      label: t('field.note'),
      value: partner.note && <span className={styles.note}>{partner.note}</span>,
    },
    { label: t('field.source'), value: <PartnerSource partner={partner} /> },
    { label: t('field.createdAt'), value: formatVnDateTime(new Date(partner.createdAt)) },
    {
      label: t('field.oldCodes'),
      value: (
        <PartnerOldCodes
          onRemove={canRemoveCodes ? setRemovingCode : undefined}
          partnerId={partner.id}
        />
      ),
    },
    ...(isPerson ? [composeNumber(t('field.identityNo'), numbers.identityNo)] : []),
    ...(numbers.otherIdentityNos.length > 0
      ? [composeNumber(t('field.otherIdentityNos'), numbers.otherIdentityNos.join(', '))]
      : []),
  ];

  return (
    <PartnerSectionCard title={t('detail.infoTitle')} titleRef={titleRef}>
      <PartnerFieldList
        fields={fields.map(({ label, value }) => ({
          label,
          value: value ?? t('companySetting.none'),
        }))}
      />
      {removingCode === null ? null : (
        <RemovePartnerOldCodeDialog
          code={removingCode}
          onClose={() => setRemovingCode(null)}
          onRemoved={handleCodeRemoved}
          partnerId={partner.id}
        />
      )}
    </PartnerSectionCard>
  );
};
