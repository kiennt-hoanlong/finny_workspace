import { useTranslation } from 'react-i18next';

import { Button, cn } from '@mindra-ui';

import styles from './partner-code-change-header.module.css';
import { PartnerCodeChangeStatusBadge } from './partner-code-change-status-badge';

import type { IPartnerCodeChange } from '@finny/shared';

interface IPartnerCodeChangeHeaderProps {
  change: IPartnerCodeChange;
  /**
   * "Rút yêu cầu": opens the question before the request is withdrawn. Left out for everyone
   * but the sender of a request that still waits (UC 4.10 3d).
   */
  onWithdraw?: () => void;
}

/**
 * Title row of the request page (design 4.10, Figma 383:23986): the title and the status, then
 * the partner's name on a line of its own.
 */
export const PartnerCodeChangeHeader = ({ change, onWithdraw }: IPartnerCodeChangeHeaderProps) => {
  const { t } = useTranslation('partner');

  return (
    <header className={styles.header}>
      <div className={styles.titleRow}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('codeChange.title')}</h1>
        <PartnerCodeChangeStatusBadge status={change.status} />
        {onWithdraw ? (
          <Button className={styles.withdraw} onClick={onWithdraw} variant="outline">
            {t('codeChange.withdraw.action')}
          </Button>
        ) : null}
      </div>
      <p className={cn(styles.partner, 'mindra-text-sm-regular')}>{change.partner.name}</p>
    </header>
  );
};
