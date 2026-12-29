import { EAuditModule, EPartnerStatus, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { cn } from '@mindra-ui';

import { getEditPartnerPath } from '../config';
import { PartnerDetailActions } from './partner-detail-actions';
import styles from './partner-detail-header.module.css';
import { PartnerStatusBadge } from './partner-status-badge';

import type { IPartner } from '@finny/shared';

import type { TPartnerDetailAction } from '../types';

interface IPartnerDetailHeaderProps {
  partner: IPartner;
  /** Actions after "Sửa", in the order of the design: "Đổi mã", "Đề xuất gộp", "Ngừng dùng", "Xóa". */
  actions?: TPartnerDetailAction[];
}

/**
 * Title row of design 4.3 (Figma 383:23724): code and name, status, then the actions, which
 * `PartnerDetailActions` lays out by width. "Sửa" needs the Update cell (QT-19 d); whoever gives
 * another action checks its own. A phone moves the name under the code.
 */
export const PartnerDetailHeader = ({ partner, actions = [] }: IPartnerDetailHeaderProps) => {
  const { t } = useTranslation('partner');
  const canEdit = useWritePermission(EAuditModule.Fin03, EPermissionAction.Update);
  const editAction: TPartnerDetailAction = {
    id: 'edit',
    label: t('detail.edit'),
    to: getEditPartnerPath(partner.id),
    buttonFrom: 'desktop',
  };
  const offered = canEdit ? [editAction, ...actions] : actions;
  // A merged partner can no longer change.
  const rowActions = partner.status === EPartnerStatus.Merged ? [] : offered;

  return (
    <header className={styles.header}>
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>
        <span className={styles.code}>{partner.code}</span>{' '}
        <span className={styles.name}>{partner.name}</span>
      </h1>
      <span className={styles.status}>
        <PartnerStatusBadge status={partner.status} />
      </span>
      {rowActions.length > 0 ? (
        <div className={styles.actions}>
          <PartnerDetailActions actions={rowActions} />
        </div>
      ) : null}
    </header>
  );
};
