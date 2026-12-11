import { EPartnerCodeChangeStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatCodeChangeSubmitter } from '../code-change-format';
import { PartnerFieldList } from './partner-field-list';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartnerCodeChange } from '@finny/shared';

interface IPartnerCodeChangeRequestCardProps {
  change: IPartnerCodeChange;
}

/**
 * Card "Yêu cầu" of design 4.10 (Figma 383:23986): what was asked, why and by whom. "Mã cũ sau
 * khi đổi" tells what an approval does to the old code, so a request that was rejected or
 * withdrawn, which changes no code, leaves it out (the design draws neither).
 */
export const PartnerCodeChangeRequestCard = ({ change }: IPartnerCodeChangeRequestCardProps) => {
  const { t } = useTranslation('partner');
  const changesCode =
    change.status === EPartnerCodeChangeStatus.Pending ||
    change.status === EPartnerCodeChangeStatus.Approved;
  const fields = [
    { label: t('codeChange.request.company'), value: change.company.name },
    { label: t('codeChange.request.oldCode'), value: change.oldCode },
    { label: t('codeChange.request.newCode'), value: change.newCode },
    { label: t('codeChange.request.reason'), value: change.reason },
    {
      label: t('codeChange.request.submitter'),
      value: formatCodeChangeSubmitter(change, t),
    },
  ];
  if (changesCode) {
    fields.push({
      label: t('codeChange.request.oldCodeFate'),
      value: t('codeChange.request.oldCodeKept', { oldCode: change.oldCode }),
    });
  }

  return (
    <PartnerSectionCard title={t('codeChange.request.title')}>
      <PartnerFieldList fields={fields} />
    </PartnerSectionCard>
  );
};
