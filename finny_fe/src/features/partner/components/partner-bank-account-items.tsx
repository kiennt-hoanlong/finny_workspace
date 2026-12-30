import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import {
  formatBankAccount,
  formatBankAccountDetails,
  getBankAccountStatus,
  revealBankAccount,
} from '../bank-account-format';
import styles from './partner-bank-account-card.module.css';
import { PartnerBankAccountMoreMenu } from './partner-bank-account-menu';
import { PartnerStatusBadge } from './partner-status-badge';

import type { IPartnerBankAccount, IPartnerRevealedNumbers } from '@finny/shared';

import type { IPartnerBankAccountRowActions } from '../types';

interface IPartnerBankAccountItemsProps {
  accounts: IPartnerBankAccount[];
  /** Left out when the menu would be empty, as for a merged partner: no "…". */
  actions?: IPartnerBankAccountRowActions;
  /** The numbers of a person's accounts in full, while "Hiện" shows them (QT-34 b). */
  revealed: IPartnerRevealedNumbers | null;
}

/**
 * Accounts of design 4.5 on a phone (Figma 192:3540): one item per account instead of a grid
 * row, its "…" at the end (Q-C1).
 */
export const PartnerBankAccountItems = ({
  accounts,
  actions,
  revealed,
}: IPartnerBankAccountItemsProps) => {
  const { t } = useTranslation('partner');

  return (
    <ul className={styles.list}>
      {accounts.map((account) => {
        const details = formatBankAccountDetails(account, t);
        return (
          <li key={account.id} className={styles.item}>
            <div className={styles.text}>
              <p className={cn(styles.title, 'mindra-text-sm-medium')}>
                {formatBankAccount(revealBankAccount(account, revealed))}
              </p>
              {details ? (
                <p className={cn(styles.summary, 'mindra-text-xs-regular')}>{details}</p>
              ) : null}
            </div>
            <PartnerStatusBadge status={getBankAccountStatus(account)} />
            {actions ? <PartnerBankAccountMoreMenu account={account} actions={actions} /> : null}
          </li>
        );
      })}
    </ul>
  );
};
