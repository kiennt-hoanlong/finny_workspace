import { ECatalogStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { getSubItemActions, isCostTypeStopped } from '../project-view';
import styles from './project.module.css';
import { RowActionsCell } from './row-actions-cell';

import type { IProject, IProjectSubItem } from '@finny/shared';

import type { IProjectPermissions, TSubItemAction } from '../project-view';

interface ISubItemTableProps {
  project: IProject;
  subItems: IProjectSubItem[];
  selectedId: string | null;
  permissions: IProjectPermissions;
  isPending: boolean;
  onAction: (action: TSubItemAction, subItem: IProjectSubItem) => void;
}

const LABEL_KEYS: Record<TSubItemAction, string> = {
  edit: 'action.edit',
  deactivate: 'action.deactivate',
  reactivate: 'action.reactivate',
  delete: 'action.delete',
};

/**
 * "Hạng mục con" (Figma 1481:76484): code, name, cost type with "Loại chi phí đã ngừng dùng" (1g),
 * status and the actions by state.
 */
export const SubItemTable = ({
  project,
  subItems,
  selectedId,
  permissions,
  isPending,
  onAction,
}: ISubItemTableProps) => {
  const { t } = useTranslation('project');

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('column.code')}</GridHeaderCell>
          <GridHeaderCell>{t('column.name')}</GridHeaderCell>
          <GridHeaderCell>{t('column.costType')}</GridHeaderCell>
          <GridHeaderCell>{t('column.status')}</GridHeaderCell>
          <GridHeaderCell aria-label={t('column.actions')} />
        </GridRow>
      </GridHead>
      <GridBody>
        {subItems.map((subItem) => (
          <GridRow key={subItem.id} isSelected={subItem.id === selectedId}>
            <GridCell>{subItem.code}</GridCell>
            <GridCell>{subItem.name}</GridCell>
            <GridCell>
              <span className={styles.labels}>
                {t('format.title', { code: subItem.costType.code, name: subItem.costType.name })}
                {isCostTypeStopped(subItem.costType) ? (
                  <Badge variant="warning">{t('label.costTypeStopped')}</Badge>
                ) : null}
              </span>
            </GridCell>
            <GridCell type="status">
              <Badge variant={subItem.status === ECatalogStatus.Active ? 'success' : 'secondary'}>
                {t(`subItemStatus.${subItem.status}`)}
              </Badge>
            </GridCell>
            <RowActionsCell
              code={subItem.code}
              actions={getSubItemActions(subItem, project, permissions).map((action) => ({
                id: action,
                label: t(LABEL_KEYS[action]),
                isDestructive: action === 'delete',
                isDisabled: action === 'reactivate' && isPending,
                onSelect: () => onAction(action, subItem),
              }))}
            />
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
