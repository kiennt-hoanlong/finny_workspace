import { useState } from 'react';

import { EAuditModule, EPartnerStatus, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { BREAKPOINT_QUERIES, useMediaQuery } from '@mindra-ui';

import { usePartnerCompanySettingsQuery } from '../use-partner-company-settings';
import { EditPartnerCompanySettingDialog } from './edit-partner-company-setting-dialog';
import { PartnerCompanySettingItems } from './partner-company-setting-items';
import { PartnerCompanySettingTable } from './partner-company-setting-table';
import { PartnerSectionCard } from './partner-section-card';
import { PartnerSectionRows } from './partner-section-rows';

import type { IPartner, IPartnerCompanySetting } from '@finny/shared';

interface IPartnerCompanySettingCardProps {
  partner: IPartner;
}

/**
 * Card "Thiết lập theo pháp nhân" of the partner page (UC 4.3 step 2, UC 4.7, design 4.7): a row
 * per company where the user may view the directory, with what applies to the partner there.
 * "Sửa" of a row needs the Update cell at the row's own company, which the row's `canUpdate`
 * says (QT-19 b), and the View cell at an active working company, which the request is checked
 * against. A merged partner only reads.
 */
export const PartnerCompanySettingCard = ({ partner }: IPartnerCompanySettingCardProps) => {
  const { t } = useTranslation('partner');
  const canWrite =
    useWritePermission(EAuditModule.Fin03, EPermissionAction.View) &&
    partner.status !== EPartnerStatus.Merged;
  const [editing, setEditing] = useState<IPartnerCompanySetting | null>(null);
  const query = usePartnerCompanySettingsQuery(partner.id);
  const isTablet = useMediaQuery(BREAKPOINT_QUERIES.tablet);
  const handleEdit = canWrite ? setEditing : undefined;

  return (
    <PartnerSectionCard isFlush note={t('companySetting.note')} title={t('companySetting.title')}>
      <PartnerSectionRows emptyText={t('companySetting.empty')} query={query}>
        {(settings) =>
          isTablet ? (
            <PartnerCompanySettingTable
              editingId={editing?.company.id}
              onEdit={handleEdit}
              settings={settings}
            />
          ) : (
            <PartnerCompanySettingItems onEdit={handleEdit} settings={settings} />
          )
        }
      </PartnerSectionRows>
      {editing ? (
        <EditPartnerCompanySettingDialog
          onClose={() => setEditing(null)}
          partner={partner}
          setting={editing}
        />
      ) : null}
    </PartnerSectionCard>
  );
};
