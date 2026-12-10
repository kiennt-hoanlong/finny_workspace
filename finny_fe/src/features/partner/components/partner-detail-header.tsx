import { EPartnerStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { buttonVariants, cn, IconButton, Menu, MenuItem, MoreHorizontalIcon } from '@mindra-ui';

import { getEditPartnerPath } from '../config';
import styles from './partner-detail-header.module.css';
import { PartnerStatusBadge } from './partner-status-badge';

import type { IPartner } from '@finny/shared';

interface IPartnerDetailHeaderProps {
  partner: IPartner;
}

/**
 * Title row of design 4.3 (Figma 383:23724): code and name, status, then the actions. A desktop
 * shows the actions as buttons; a tablet and a phone fold them into the "…" menu, and a phone
 * moves the name under the code.
 */
export const PartnerDetailHeader = ({ partner }: IPartnerDetailHeaderProps) => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const editPath = getEditPartnerPath(partner.id);
  // A merged partner can no longer change.
  const canEdit = partner.status !== EPartnerStatus.Merged;

  const handleEdit = (): void => {
    void navigate(editPath);
  };

  return (
    <header className={styles.header}>
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>
        <span className={styles.code}>{partner.code}</span>{' '}
        <span className={styles.name}>{partner.name}</span>
      </h1>
      <span className={styles.status}>
        <PartnerStatusBadge status={partner.status} />
      </span>
      {canEdit ? (
        <div className={styles.actions}>
          <Link
            className={buttonVariants({ variant: 'outline', className: styles.button })}
            to={editPath}
          >
            {t('detail.edit')}
          </Link>
          <div className={styles.more}>
            <Menu
              align="end"
              trigger={
                <IconButton aria-label={t('list.more')} variant="outline">
                  <MoreHorizontalIcon />
                </IconButton>
              }
            >
              <MenuItem onSelect={handleEdit}>{t('detail.edit')}</MenuItem>
            </Menu>
          </div>
        </div>
      ) : null}
    </header>
  );
};
