import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { usePermission, useWritePermission } from '@/features/access';
import { IconButton, Menu, MenuItem, MoreHorizontalIcon } from '@mindra-ui';

import { IMPORT_PARTNERS_PATH, PARTNER_MERGE_SUGGESTIONS_PATH } from '../config';
import { PartnerImportLabel } from './partner-import-label';
import { PartnerMergeSuggestionsLabel } from './partner-merge-suggestions-label';

/**
 * "…" button of the title row on a phone (Figma 191:1093). It holds what the row has no room for:
 * "Đề xuất gộp (N)" for a user who may view the partners, the count sharing its query with the
 * button of the title row; then "Nhập từ Excel" with the rows that wait for a choice, for a user
 * who may create partners (QT-19 c). With neither the menu would be empty, so there is no button.
 */
export const PartnerListMoreMenu = () => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const canViewSuggestions = usePermission(EAuditModule.Fin03, EPermissionAction.View);
  const canImport = useWritePermission(EAuditModule.Fin03, EPermissionAction.Create);

  const handleMergeSuggestions = (): void => {
    void navigate(PARTNER_MERGE_SUGGESTIONS_PATH);
  };

  const handleImport = (): void => {
    void navigate(IMPORT_PARTNERS_PATH);
  };

  if (!canViewSuggestions && !canImport) return null;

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
      {canImport ? (
        <MenuItem onSelect={handleImport}>
          <PartnerImportLabel />
        </MenuItem>
      ) : null}
    </Menu>
  );
};
