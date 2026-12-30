import { useTranslation } from 'react-i18next';

import {
  Button,
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  Tooltip,
} from '@mindra-ui';

import { getGroupHasPartnersText } from '../partner-error-text';
import styles from './partner-group-dialog.module.css';

import type { IPartnerGroup } from '@finny/shared';

interface IPartnerGroupTableProps {
  groups: IPartnerGroup[];
  /** The group whose row is open already. */
  editingId?: string;
  /** A group is being saved: nothing else starts. */
  isBusy: boolean;
  /** `opener`: the button pressed, which takes the focus back afterwards. */
  onEdit: (group: IPartnerGroup, opener: HTMLElement) => void;
  onDelete: (group: IPartnerGroup, opener: HTMLElement) => void;
}

interface IPartnerGroupDeleteButtonProps extends Pick<
  IPartnerGroupTableProps,
  'isBusy' | 'onDelete'
> {
  group: IPartnerGroup;
}

/** "Xóa" of a group without partners; dimmed and saying why for any other (UC 4.1 8d). */
const PartnerGroupDeleteButton = ({ group, isBusy, onDelete }: IPartnerGroupDeleteButtonProps) => {
  const { t } = useTranslation('partner');
  const name = t('group.deleteOf', { code: group.code });

  if (group.partnerCount > 0) {
    return (
      <Tooltip content={getGroupHasPartnersText(group.partnerCount, t)}>
        <Button aria-disabled aria-label={name} className={styles.dimmed} size="sm" variant="link">
          {t('group.delete')}
        </Button>
      </Tooltip>
    );
  }
  return (
    <Button
      aria-label={name}
      className={styles.delete}
      disabled={isBusy}
      onClick={(event) => onDelete(group, event.currentTarget)}
      size="sm"
      variant="link"
    >
      {t('group.delete')}
    </Button>
  );
};

/** The groups by code, each with its partners, "Sửa" and "Xóa" (UC 4.1 step 8). */
export const PartnerGroupTable = ({
  groups,
  editingId,
  isBusy,
  onEdit,
  onDelete,
}: IPartnerGroupTableProps) => {
  const { t } = useTranslation('partner');

  return (
    <DataGrid className={styles.table}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('group.code')}</GridHeaderCell>
          <GridHeaderCell>{t('group.name')}</GridHeaderCell>
          <GridHeaderCell type="number">{t('group.partnerCount')}</GridHeaderCell>
          <GridHeaderCell>
            <span className={styles.srOnly}>{t('group.actions')}</span>
          </GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {groups.map((group) => (
          <GridRow key={group.id}>
            <GridCell>{group.code}</GridCell>
            <GridCell className={styles.groupName}>{group.name}</GridCell>
            <GridCell type="number">{formatVnNumber(group.partnerCount, 0)}</GridCell>
            <GridCell type="actions">
              <span className={styles.rowActions}>
                <Button
                  aria-label={t('group.editOf', { code: group.code })}
                  disabled={isBusy || group.id === editingId}
                  onClick={(event) => onEdit(group, event.currentTarget)}
                  size="sm"
                  variant="link"
                >
                  {t('group.edit')}
                </Button>
                <PartnerGroupDeleteButton group={group} isBusy={isBusy} onDelete={onDelete} />
              </span>
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
