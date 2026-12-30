import { useTranslation } from 'react-i18next';

import { IconButton, Menu, MenuItem, MenuSeparator, MoreHorizontalIcon } from '@mindra-ui';

import { formatBankAccount } from '../bank-account-format';

import type { IPartnerBankAccount } from '@finny/shared';

import type { IPartnerBankAccountRowActions } from '../types';

interface IPartnerBankAccountMenuProps {
  account: IPartnerBankAccount;
  actions: IPartnerBankAccountRowActions;
}

/**
 * Items of an account's menu (design 4.5), the same behind "Sửa ▾" and behind "…" (Q-C1), each
 * for the user who holds its cell (QT-19 d, e). Only an account in use can become the default.
 * While a change from the menu is on its way, "Sửa" and "Ngừng dùng" wait too: their dialogs save
 * against the version of the row they open on, which that change may be about to replace.
 */
export const PartnerBankAccountMenuItems = ({ account, actions }: IPartnerBankAccountMenuProps) => {
  const { t } = useTranslation('partner');
  const { canUpdate, canDelete, isBusy, onEdit, onChange, onDeactivate, onDelete } = actions;
  const canBeDefault = canUpdate && account.isActive && !account.isDefault;

  return (
    <>
      {canUpdate ? (
        <MenuItem disabled={isBusy} onSelect={() => onEdit(account)}>
          {t('bank.edit')}
        </MenuItem>
      ) : null}
      {canBeDefault ? (
        <MenuItem disabled={isBusy} onSelect={() => onChange(account, { isDefault: true })}>
          {t('bank.setDefault')}
        </MenuItem>
      ) : null}
      {canDelete ? (
        <>
          {account.isActive ? (
            <MenuItem disabled={isBusy} onSelect={() => onDeactivate(account)}>
              {t('bank.deactivate')}
            </MenuItem>
          ) : (
            <MenuItem disabled={isBusy} onSelect={() => onChange(account, { isActive: true })}>
              {t('bank.activate')}
            </MenuItem>
          )}
          <MenuSeparator />
          <MenuItem onSelect={() => onDelete(account)} variant="destructive">
            {t('bank.delete')}
          </MenuItem>
        </>
      ) : null}
    </>
  );
};

/** "…" at the end of an account row on a tablet and of an account item on a phone (Q-C1). */
export const PartnerBankAccountMoreMenu = ({ account, actions }: IPartnerBankAccountMenuProps) => {
  const { t } = useTranslation('partner');

  return (
    <Menu
      align="end"
      trigger={
        <IconButton
          aria-label={t('bank.moreOf', { account: formatBankAccount(account) })}
          size="sm"
          variant="ghost"
        >
          <MoreHorizontalIcon />
        </IconButton>
      }
    >
      <PartnerBankAccountMenuItems account={account} actions={actions} />
    </Menu>
  );
};
