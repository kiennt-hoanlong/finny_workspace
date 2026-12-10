import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useWritePermission } from '@/features/access';
import { IconButton, Menu, MenuItem, MoreHorizontalIcon } from '@mindra-ui';

import { IMPORT_PARTNERS_PATH } from '../config';
import { PartnerImportLabel } from './partner-import-label';

/**
 * "…" button of the title row on a phone (Figma 191:1093). It holds "Nhập từ Excel", which the
 * row has no room for, with the rows that wait for a choice. Importing needs the right to create
 * partners (QT-19 c): without it the menu would be empty, so there is no button.
 */
export const PartnerListMoreMenu = () => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const canImport = useWritePermission(EAuditModule.Fin03, EPermissionAction.Create);

  const handleImport = (): void => {
    void navigate(IMPORT_PARTNERS_PATH);
  };

  if (!canImport) return null;

  return (
    <Menu
      align="end"
      trigger={
        <IconButton aria-label={t('list.more')} variant="outline">
          <MoreHorizontalIcon />
        </IconButton>
      }
    >
      <MenuItem onSelect={handleImport}>
        <PartnerImportLabel />
      </MenuItem>
    </Menu>
  );
};
