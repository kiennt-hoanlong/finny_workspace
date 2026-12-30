import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { usePermission, useWritePermission } from '@/features/access';
import { cn, IconButton, Menu, MenuItem, MoreHorizontalIcon } from '@mindra-ui';

import { PARTNER_MERGE_SUGGESTIONS_PATH } from '../config';
import { usePartnerImportPath } from '../use-partner-import-tab';
import { PartnerImportLabel } from './partner-import-label';
import styles from './partner-list-more-menu.module.css';
import { PartnerMergeSuggestionsLabel } from './partner-merge-suggestions-label';

import type { IPartnerExport } from '../use-partner-export';

interface IPartnerListMoreMenuProps {
  /** "Nhóm đối tác": the page opens the dialog, as its title row does. */
  onOpenGroups: () => void;
  /** "Xuất ra Excel", run by the page so that the title row's button shares its state. */
  partnerExport?: Pick<IPartnerExport, 'start' | 'isExporting' | 'isEmpty'>;
}

/** "Nhập từ Excel", on its own: only who may create partners reads how many rows wait. */
const PartnerImportMenuItem = () => {
  const navigate = useNavigate();
  const path = usePartnerImportPath();

  const handleSelect = (): void => {
    void navigate(path);
  };

  return (
    <MenuItem onSelect={handleSelect}>
      <PartnerImportLabel />
    </MenuItem>
  );
};

/**
 * "…" button of the title row below a desktop (Figma 191:1093). It holds what the row has no room for:
 * the same buttons in the order of UC 4.1: "Danh sách đề xuất gộp (N)" for a user who may view the
 * partners, the count sharing its query with the title row's button; "Nhóm đối tác" for a user who
 * may update them (QT-35 b); "Xuất ra Excel" for a user who may export (QT-36), held with the reason
 * under it when there is nothing to export (6a); "Nhập từ Excel" with the rows that wait for a
 * choice, for a user who may create partners (QT-19 c). With none of them the menu would be empty:
 * no button.
 */
export const PartnerListMoreMenu = ({ onOpenGroups, partnerExport }: IPartnerListMoreMenuProps) => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const canViewSuggestions = usePermission(EAuditModule.Fin03, EPermissionAction.View);
  const canUpdateGroups = useWritePermission(EAuditModule.Fin03, EPermissionAction.Update);
  const canImport = useWritePermission(EAuditModule.Fin03, EPermissionAction.Create);
  const canExport = useWritePermission(EAuditModule.Fin03, EPermissionAction.Export);
  const exportItem = canExport && partnerExport ? partnerExport : null;

  const handleMergeSuggestions = (): void => {
    void navigate(PARTNER_MERGE_SUGGESTIONS_PATH);
  };

  if (!canViewSuggestions && !canUpdateGroups && !exportItem && !canImport) return null;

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
      {canUpdateGroups ? <MenuItem onSelect={onOpenGroups}>{t('group.title')}</MenuItem> : null}
      {exportItem ? (
        <MenuItem
          disabled={exportItem.isExporting}
          isHeld={exportItem.isEmpty}
          onSelect={exportItem.start}
        >
          {exportItem.isExporting ? t('list.exporting') : t('list.export')}
          {exportItem.isEmpty ? (
            <span className={cn(styles.reason, 'mindra-text-xs-regular')}>{t('export.empty')}</span>
          ) : null}
        </MenuItem>
      ) : null}
      {canImport ? <PartnerImportMenuItem /> : null}
    </Menu>
  );
};
