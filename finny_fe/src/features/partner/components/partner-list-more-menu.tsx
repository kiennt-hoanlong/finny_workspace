import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { CanWrite } from '@/features/access';
import { IconButton, Menu, MenuItem, MoreHorizontalIcon } from '@mindra-ui';

import { IMPORT_PARTNERS_PATH } from '../config';

import type { IPartnerExport } from '../use-partner-export';

interface IPartnerListMoreMenuProps {
  /** "Xuất ra Excel", run by the page so that the title row's button shares its state. */
  partnerExport?: Pick<IPartnerExport, 'start' | 'isExporting'>;
}

/**
 * "…" button of the title row on a phone (Figma 191:1093). It holds what the row has no room
 * for: "Xuất ra Excel" for a user who may export, then "Nhập từ Excel".
 */
export const PartnerListMoreMenu = ({ partnerExport }: IPartnerListMoreMenuProps) => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const exportLabel = partnerExport?.isExporting ? t('list.exporting') : t('list.export');

  const handleImport = (): void => {
    void navigate(IMPORT_PARTNERS_PATH);
  };

  return (
    <Menu
      align="end"
      trigger={
        <IconButton aria-label={t('list.more')} variant="outline">
          <MoreHorizontalIcon />
        </IconButton>
      }
    >
      {partnerExport ? (
        <CanWrite action={EPermissionAction.Export} module={EAuditModule.Fin03}>
          <MenuItem disabled={partnerExport.isExporting} onSelect={partnerExport.start}>
            {exportLabel}
          </MenuItem>
        </CanWrite>
      ) : null}
      <MenuItem onSelect={handleImport}>{t('list.import')}</MenuItem>
    </Menu>
  );
};
