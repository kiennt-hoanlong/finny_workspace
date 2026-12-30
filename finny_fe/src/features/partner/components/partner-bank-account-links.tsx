import { useTranslation } from 'react-i18next';

import { Button, cn, GridCell } from '@mindra-ui';

import { formatBankAccount } from '../bank-account-format';
import styles from './partner-bank-account-card.module.css';

import type { IPartnerBankAccount } from '@finny/shared';
import type { ReactNode, Ref, RefObject } from 'react';

import type { IPartnerBankAccountRowActions, TPartnerBankAccountLink } from '../types';

interface IBankAccountLinkProps {
  account: IPartnerBankAccount;
  /** What it does, as it reads: "Sửa". */
  action: string;
  onPress: () => void;
  /** Another change is on its way: the link waits, and keeps the focus it may have. */
  isBusy?: boolean;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
}

const BankAccountLink = ({
  account,
  action,
  onPress,
  isBusy = false,
  className,
  ref,
}: IBankAccountLinkProps) => {
  const { t } = useTranslation('partner');

  return (
    <Button
      ref={ref}
      aria-disabled={isBusy}
      aria-label={t('bank.actionOf', { action, account: formatBankAccount(account) })}
      className={cn(styles.link, className)}
      onClick={isBusy ? undefined : onPress}
      size="sm"
      variant="link"
    >
      {action}
    </Button>
  );
};

interface IPartnerBankAccountRowLinksProps {
  account: IPartnerBankAccount;
  actions: IPartnerBankAccountRowActions;
  /** "Sửa" of the row, which takes the focus from a link that goes. */
  editRef: RefObject<HTMLButtonElement | null>;
}

/**
 * "Đặt làm mặc định" in the column "Mặc định" of an account that may take the flag. Figma does not
 * draw it: a column of its own would leave the holder none of a narrow desktop.
 */
export const PartnerBankAccountDefaultLink = ({
  account,
  actions: { isBusy, onChange },
  editRef,
}: IPartnerBankAccountRowLinksProps) => {
  const { t } = useTranslation('partner');

  const handlePress = (): void => {
    // The link goes once the account has the flag: the keyboard goes on from "Sửa" of the row.
    editRef.current?.focus();
    onChange(account, { isDefault: true });
  };

  return (
    <BankAccountLink
      account={account}
      action={t('bank.setDefault')}
      className={styles.setDefault}
      isBusy={isBusy}
      onPress={handlePress}
    />
  );
};

interface IPartnerBankAccountLinksProps extends IPartnerBankAccountRowLinksProps {
  /** The columns, in order. */
  links: TPartnerBankAccountLink[];
}

/**
 * The end of an account's row on a desktop (Figma 3450:606034): a cell for each link of the user,
 * which do what the items of the menu do on a tablet and a phone (`PartnerBankAccountMoreMenu`), and
 * wait as they do.
 */
export const PartnerBankAccountLinks = ({
  account,
  actions: { isBusy, onEdit, onChange, onDeactivate, onDelete },
  editRef,
  links,
}: IPartnerBankAccountLinksProps) => {
  const { t } = useTranslation('partner');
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
    inUse: <BankAccountLink {...inUse} account={account} isBusy={isBusy} />,
    delete: (
      <BankAccountLink
        account={account}
        action={t('bank.delete')}
        className={styles.destructive}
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
