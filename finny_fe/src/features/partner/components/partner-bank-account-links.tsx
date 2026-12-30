import { useRef } from 'react';

import { useTranslation } from 'react-i18next';

import { Button, cn, GridCell } from '@mindra-ui';

import { canBecomeDefault, formatBankAccount } from '../bank-account-format';
import styles from './partner-bank-account-card.module.css';

import type { IPartnerBankAccount } from '@finny/shared';
import type { ReactNode, Ref } from 'react';

import type { IPartnerBankAccountRowActions, TPartnerBankAccountLink } from '../types';

interface IBankAccountLinkProps {
  account: IPartnerBankAccount;
  /** What it does, as it reads: "Sửa". */
  action: string;
  onPress: () => void;
  /** Another change is on its way: the link waits, and keeps the focus it may have. */
  isBusy?: boolean;
  isDestructive?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

const BankAccountLink = ({
  account,
  action,
  onPress,
  isBusy = false,
  isDestructive = false,
  ref,
}: IBankAccountLinkProps) => {
  const { t } = useTranslation('partner');

  return (
    <Button
      ref={ref}
      aria-disabled={isBusy}
      aria-label={t('bank.actionOf', { action, account: formatBankAccount(account) })}
      className={cn(styles.link, isDestructive && styles.destructive)}
      onClick={isBusy ? undefined : onPress}
      size="sm"
      variant="link"
    >
      {action}
    </Button>
  );
};

interface IPartnerBankAccountLinksProps {
  account: IPartnerBankAccount;
  actions: IPartnerBankAccountRowActions;
  /** The columns, in order: an account a link is not for leaves its cell empty. */
  links: TPartnerBankAccountLink[];
}

/**
 * The end of an account's row on a desktop (Figma 3450:606034): a cell for each link of the user,
 * which do what the items of the menu do on a tablet and a phone (`PartnerBankAccountMoreMenu`), and
 * wait as they do.
 */
export const PartnerBankAccountLinks = ({
  account,
  actions,
  links,
}: IPartnerBankAccountLinksProps) => {
  const { t } = useTranslation('partner');
  const editRef = useRef<HTMLButtonElement>(null);
  const { isBusy, onEdit, onChange, onDeactivate, onDelete } = actions;

  const handleSetDefault = (): void => {
    // The link goes once the account has the flag: the keyboard goes on from "Sửa" of the row.
    editRef.current?.focus();
    onChange(account, { isDefault: true });
  };
  // One link, whichever it reads: it keeps the focus as it turns into the other.
  const inUse = account.isActive
    ? { action: t('bank.deactivate'), onPress: () => onDeactivate(account) }
    : { action: t('bank.activate'), onPress: () => onChange(account, { isActive: true }) };
  const cells: Record<TPartnerBankAccountLink, ReactNode> = {
    edit: (
      <BankAccountLink
        ref={editRef}
        account={account}
        action={t('bank.edit')}
        isBusy={isBusy}
        onPress={() => onEdit(account)}
      />
    ),
    setDefault: canBecomeDefault(account) ? (
      <BankAccountLink
        account={account}
        action={t('bank.setDefault')}
        isBusy={isBusy}
        onPress={handleSetDefault}
      />
    ) : null,
    inUse: <BankAccountLink {...inUse} account={account} isBusy={isBusy} />,
    delete: (
      <BankAccountLink
        isDestructive
        account={account}
        action={t('bank.delete')}
        onPress={() => onDelete(account)}
      />
    ),
  };

  return links.map((link) => (
    <GridCell key={link} type="actions">
      {cells[link]}
    </GridCell>
  ));
};
