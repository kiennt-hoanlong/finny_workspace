import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { usePermission, useWritePermission } from '@/features/access';
import { IconButton, Menu, MenuItem, MoreHorizontalIcon } from '@mindra-ui';

import { IMPORT_PARTNERS_PATH, PARTNER_MERGE_SUGGESTIONS_PATH } from '../config';
import { PartnerImportLabel } from './partner-import-label';
import { PartnerMergeSuggestionsLabel } from './partner-merge-suggestions-label';

import type { IPartnerExport } from '../use-partner-export';

interface IPartnerListMoreMenuProps {
  /** "Xuất ra Excel", run by the page so that the title row's button shares its state. */
  partnerExport?: Pick<IPartnerExport, 'start' | 'isExporting'>;
}

/**
 * "…" button of the title row on a phone (Figma 191:1093). It holds what the row has no room for:
 * the same buttons in the order of the wireframe of UC 4.1: "Đề xuất gộp (N)" for a user who may
 * view the partners, the count sharing its query with the title row's button; "Xuất ra Excel" for
 * a user who may export (QT-36); "Nhập từ Excel" with the rows that wait for a choice, for a user
 * who may create partners (QT-19 c). With none of them the menu would be empty: no button.
 */
export const PartnerListMoreMenu = ({ partnerExport }: IPartnerListMoreMenuProps) => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const canViewSuggestions = usePermission(EAuditModule.Fin03, EPermissionAction.View);
  const canImport = useWritePermission(EAuditModule.Fin03, EPermissionAction.Create);
  const canExport = useWritePermission(EAuditModule.Fin03, EPermissionAction.Export);
  const exportItem = canExport && partnerExport ? partnerExport : null;

  const handleMergeSuggestions = (): void => {
    void navigate(PARTNER_MERGE_SUGGESTIONS_PATH);
  };

  const handleImport = (): void => {
    void navigate(IMPORT_PARTNERS_PATH);
  };

  if (!canViewSuggestions && !exportItem && !canImport) return null;

  return (
    <Menu
      align="end"
      trigger={
        <IconButton aria-label={t('list.more')} variant="outline">
          <MoreHorizontalIcon />
        </IconButton>
      }
    >
      {canViewSuggestions ? (
        <MenuItem onSelect={handleMergeSuggestions}>
          <PartnerMergeSuggestionsLabel />
        </MenuItem>
      ) : null}
      {exportItem ? (
        <MenuItem disabled={exportItem.isExporting} onSelect={exportItem.start}>
          {exportItem.isExporting ? t('list.exporting') : t('list.export')}
        </MenuItem>
      ) : null}
      {canImport ? (
        <MenuItem onSelect={handleImport}>
          <PartnerImportLabel />
        </MenuItem>
      ) : null}
    </Menu>
  );
};
