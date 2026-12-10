import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Can } from '@/features/access';
import { IconButton, Menu, MenuItem, MoreHorizontalIcon } from '@mindra-ui';

import { IMPORT_PARTNERS_PATH, PARTNER_MERGE_SUGGESTIONS_PATH } from '../config';
import { PartnerMergeSuggestionsLabel } from './partner-merge-suggestions-label';

/**
 * "…" button of the title row on a phone (Figma 191:1093). It holds what the row has no room for:
 * "Đề xuất gộp (N)", for a user who may view the partners, then "Nhập từ Excel". The count shares
 * its query with the button of the title row.
 */
export const PartnerListMoreMenu = () => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();

  const handleMergeSuggestions = (): void => {
    void navigate(PARTNER_MERGE_SUGGESTIONS_PATH);
  };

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
      <Can action={EPermissionAction.View} module={EAuditModule.Fin03}>
        <MenuItem onSelect={handleMergeSuggestions}>
          <PartnerMergeSuggestionsLabel />
        </MenuItem>
      </Can>
      <MenuItem onSelect={handleImport}>{t('list.import')}</MenuItem>
    </Menu>
  );
};
