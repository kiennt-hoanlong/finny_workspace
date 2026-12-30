import { useRef } from 'react';

import { useTranslation } from 'react-i18next';

import { DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import {
  canBecomeDefault,
  getBankAccountBankLabel,
  getBankAccountLinks,
  getBankAccountStatus,
  revealBankAccount,
} from '../bank-account-format';
import styles from './partner-bank-account-card.module.css';
import {
  PartnerBankAccountDefaultLink,
  PartnerBankAccountLinks,
} from './partner-bank-account-links';
import { PartnerBankAccountMoreMenu } from './partner-bank-account-menu';
import { PartnerStatusBadge } from './partner-status-badge';

import type { IPartnerBankAccount, IPartnerRevealedNumbers } from '@finny/shared';

import type { IPartnerBankAccountRowActions, TPartnerBankAccountLink } from '../types';

interface IPartnerBankAccountTableProps {
  accounts: IPartnerBankAccount[];
  /** Left out when the user may do nothing, as on a merged partner: no column for it. */
  actions?: IPartnerBankAccountRowActions;
  /** A desktop: every column, then one for each link. A tablet: four columns and "…". */
  isWide: boolean;
  /** The numbers of a person's accounts in full, while "Hiện" shows them (QT-34 b). */
  revealed: IPartnerRevealedNumbers | null;
}

interface IPartnerBankAccountRowProps extends Omit<IPartnerBankAccountTableProps, 'accounts'> {
  account: IPartnerBankAccount;
  links: TPartnerBankAccountLink[];
}

const PartnerBankAccountRow = ({
  account,
  actions,
  links,
  isWide,
  revealed,
}: IPartnerBankAccountRowProps) => {
  const { t } = useTranslation('partner');
  const editRef = useRef<HTMLButtonElement>(null);
  const { accountNo } = revealBankAccount(account, revealed);
  const bank = getBankAccountBankLabel(account);
  const canSetDefault = isWide && actions?.canUpdate === true && canBecomeDefault(account);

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
      <GridCell>
        {account.isDefault ? t('bank.yes') : null}
        {canSetDefault ? (
          <PartnerBankAccountDefaultLink account={account} actions={actions} editRef={editRef} />
        ) : null}
      </GridCell>
      <GridCell type="status">
        <PartnerStatusBadge status={getBankAccountStatus(account)} />
      </GridCell>
      {actions && isWide ? (
        <PartnerBankAccountLinks
          account={account}
          actions={actions}
          editRef={editRef}
          links={links}
        />
      ) : null}
      {actions && !isWide ? (
        <GridCell type="actions">
          <PartnerBankAccountMoreMenu account={account} actions={actions} />
        </GridCell>
      ) : null}
    </GridRow>
  );
};

/** Accounts of design 4.5 on a desktop (Figma 3450:606034) and on a tablet (Figma 192:3341). */
export const PartnerBankAccountTable = ({
  accounts,
  actions,
  isWide,
  revealed,
}: IPartnerBankAccountTableProps) => {
  const { t } = useTranslation('partner');
  const links = actions && isWide ? getBankAccountLinks(actions) : [];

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
          {links.map((link) => (
            <GridHeaderCell
              key={link}
              aria-label={t('bank.column.actions')}
              className={styles[link]}
            />
          ))}
          {actions && !isWide ? (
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
            links={links}
            revealed={revealed}
          />
        ))}
      </GridBody>
    </DataGrid>
  );
};
