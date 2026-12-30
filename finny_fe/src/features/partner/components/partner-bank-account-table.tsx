import { useTranslation } from 'react-i18next';

import {
  DataGrid,
  GridActionsCell,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import {
  formatBankAccount,
  getBankAccountBankLabel,
  getBankAccountStatus,
  revealBankAccount,
} from '../bank-account-format';
import styles from './partner-bank-account-card.module.css';
import {
  PartnerBankAccountMenuItems,
  PartnerBankAccountMoreMenu,
} from './partner-bank-account-menu';
import { PartnerStatusBadge } from './partner-status-badge';

import type { IPartnerBankAccount, IPartnerRevealedNumbers } from '@finny/shared';

import type { IPartnerBankAccountRowActions } from '../types';

interface IPartnerBankAccountTableProps {
  accounts: IPartnerBankAccount[];
  /** Left out when the menu would be empty, as for a merged partner: no column for it. */
  actions?: IPartnerBankAccountRowActions;
  /** A desktop: every column, and "Sửa ▾" opens the menu. A tablet: four columns and "…". */
  isWide: boolean;
  /** The numbers of a person's accounts in full, while "Hiện" shows them (QT-34 b). */
  revealed: IPartnerRevealedNumbers | null;
}

interface IPartnerBankAccountRowProps extends Omit<IPartnerBankAccountTableProps, 'accounts'> {
  account: IPartnerBankAccount;
}

/**
 * The last cell of a row: "Sửa ▾" as the desktop grid of design 4.5 has it, "…" on a tablet. A
 * user without the Update cell sees no "Sửa" (UC 4.5, 1a), so "…" opens the menu for them.
 */
const PartnerBankAccountActionsCell = ({
  account,
  actions,
  isWide,
}: Required<Omit<IPartnerBankAccountRowProps, 'revealed'>>) => {
  const { t } = useTranslation('partner');

  if (!isWide || !actions.canUpdate) {
    return (
      <GridCell type="actions">
        <PartnerBankAccountMoreMenu account={account} actions={actions} />
      </GridCell>
    );
  }
  return (
    <GridActionsCell
      label={t('bank.edit')}
      menuLabel={t('bank.editOf', { account: formatBankAccount(account) })}
    >
      <PartnerBankAccountMenuItems account={account} actions={actions} />
    </GridActionsCell>
  );
};

const PartnerBankAccountRow = ({
  account,
  actions,
  isWide,
  revealed,
}: IPartnerBankAccountRowProps) => {
  const { t } = useTranslation('partner');
  const { accountNo } = revealBankAccount(account, revealed);
  const bank = getBankAccountBankLabel(account);

  return (
    <GridRow>
      <GridCell title={bank}>{bank}</GridCell>
      <GridCell title={accountNo}>{accountNo}</GridCell>
      {isWide ? (
        <>
          <GridCell title={account.accountHolder ?? undefined}>{account.accountHolder}</GridCell>
          <GridCell title={account.branch ?? undefined}>{account.branch}</GridCell>
        </>
      ) : null}
      <GridCell>{account.isDefault ? t('bank.yes') : null}</GridCell>
      <GridCell type="status">
        <PartnerStatusBadge status={getBankAccountStatus(account)} />
      </GridCell>
      {actions ? (
        <PartnerBankAccountActionsCell account={account} actions={actions} isWide={isWide} />
      ) : null}
    </GridRow>
  );
};

/** Accounts of design 4.5 on a desktop (Figma 192:4275) and on a tablet (Figma 192:3341). */
export const PartnerBankAccountTable = ({
  accounts,
  actions,
  isWide,
  revealed,
}: IPartnerBankAccountTableProps) => {
  const { t } = useTranslation('partner');

  return (
    <DataGrid className={styles.grid}>
      <GridHead>
        <GridRow>
          <GridHeaderCell className={styles.bank}>{t('bank.column.bank')}</GridHeaderCell>
          <GridHeaderCell className={styles.accountNo}>{t('bank.column.accountNo')}</GridHeaderCell>
          {isWide ? (
            <>
              <GridHeaderCell>{t('bank.column.accountHolder')}</GridHeaderCell>
              <GridHeaderCell className={styles.branch}>{t('bank.column.branch')}</GridHeaderCell>
            </>
          ) : null}
          <GridHeaderCell className={styles.isDefault}>{t('bank.column.isDefault')}</GridHeaderCell>
          <GridHeaderCell className={styles.status}>{t('bank.column.status')}</GridHeaderCell>
          {actions ? (
            <GridHeaderCell aria-label={t('bank.column.actions')} className={styles.actions} />
          ) : null}
        </GridRow>
      </GridHead>
      <GridBody>
        {accounts.map((account) => (
          <PartnerBankAccountRow
            key={account.id}
            account={account}
            actions={actions}
            isWide={isWide}
            revealed={revealed}
          />
        ))}
      </GridBody>
    </DataGrid>
  );
};
