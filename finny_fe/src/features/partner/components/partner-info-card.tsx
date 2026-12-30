import { EAuditModule, EPartnerStatus, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { formatVnDateTime } from '@/lib';

import { composeIdentityFields, composePartnerFields } from '../partner-fields';
import { useCardRemoval } from '../use-card-removal';
import { PartnerFieldList } from './partner-field-list';
import { PartnerOldCodes } from './partner-old-codes';
import { PartnerPersonNumber } from './partner-person-number';
import { PartnerSectionCard } from './partner-section-card';
import { PartnerSource } from './partner-source';
import { RemovePartnerOldCodeDialog } from './remove-partner-old-code-dialog';

import type { IPartner } from '@finny/shared';

import type { IPartnerField } from '../types';
import type { IPartnerNumberReveal } from '../use-partner-number-reveal';

interface IPartnerInfoCardProps {
  partner: IPartner;
  /** "Hiện" of the page: the numbers of a person come masked (QT-34). */
  reveal: IPartnerNumberReveal;
}

/**
 * Card "Thông tin chung" of design 4.3 (Figma 736:305866): every field of table 4.2 in the order
 * drawn, then where the partner and its old codes come from (UC 4.3 step 1), laid out by
 * `PartnerFieldList`. "Xóa" by the code of an Excel row shows to the holders of the Update cell
 * (step 7); a merged partner only reads (1a).
 */
export const PartnerInfoCard = ({ partner, reveal }: IPartnerInfoCardProps) => {
  const { t } = useTranslation('partner');
  const canUpdate = useWritePermission(EAuditModule.Fin03, EPermissionAction.Update);
  const { titleRef, removing: removingCode, ask, close } = useCardRemoval<string>();
  const canRemoveCodes = canUpdate && partner.status !== EPartnerStatus.Merged;
  const { taxCode, identityNo, otherIdentityNos } = reveal.shown ?? partner;
  const shown: IPartner = { ...partner, taxCode, identityNo, otherIdentityNos };

  const composeNumber = (label: string, number: string | null): IPartnerField => ({
    label,
    value: number && <PartnerPersonNumber field={label} number={number} reveal={reveal} />,
  });
  const fields: IPartnerField[] = [
    ...composePartnerFields(shown, t, composeNumber),
    { label: t('field.source'), value: <PartnerSource partner={partner} /> },
    { label: t('field.createdAt'), value: formatVnDateTime(new Date(partner.createdAt)) },
    {
      label: t('field.oldCodes'),
      value: <PartnerOldCodes onRemove={canRemoveCodes ? ask : undefined} partnerId={partner.id} />,
    },
    ...composeIdentityFields(shown, t, composeNumber),
  ];

  return (
    <PartnerSectionCard title={t('detail.infoTitle')} titleRef={titleRef}>
      <PartnerFieldList fields={fields} />
      {removingCode === null ? null : (
        <RemovePartnerOldCodeDialog
          code={removingCode}
          onClose={close}
          onRemoved={close}
          partnerId={partner.id}
        />
      )}
    </PartnerSectionCard>
  );
};
