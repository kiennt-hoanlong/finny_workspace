import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { hasUnsavedChanges } from '@/lib';
import { AppHeaderAvatar, ArrowLeftIcon, MenuItem, UsersIcon } from '@mindra-ui';

import { isKeptToProfile, PROFILE_PATH } from '../config';
import { useLogoutMutation, useSessionQuery } from '../hooks';
import { UnsavedChangesDialog } from './unsaved-changes-dialog';

import type { ReactNode } from 'react';

/** "TA" for "Trần An", "NB" for "Nguyễn Văn Bình": the first letters of the first and last words. */
const getInitials = (name: string): string => {
  const words = name.trim().split(/\s+/);
  const ends = words.length > 1 ? [words.at(0), words.at(-1)] : words;
  return ends
    .map((word = '') => word.charAt(0))
    .join('')
    .toLocaleUpperCase();
};

interface IUserMenuProps {
  /** Items other features add. */
  children?: ReactNode;
  /** A count on the button, and the words that say it after the name of the button. */
  badge?: { count: number; label: string };
}

/**
 * Figma "Account Trigger" with "Menu / Tài khoản": the signed-in user's initials, opening their
 * name, their profile (FIN-01 UC 4.2, open to every user), the items other features add after it
 * (`children`, such as "Đề nghị chờ tôi duyệt") and the logout. Those items are left out for someone
 * who only has their profile (UC 4.1, 5b and 5c): not mounted, they ask the server nothing.
 */
export const UserMenu = ({ children, badge }: IUserMenuProps) => {
  const { t } = useTranslation('common');
  const { data: user } = useSessionQuery();
  const { mutate: logout, isPending } = useLogoutMutation();
  const navigate = useNavigate();
  const [isAskingToLogOut, setIsAskingToLogOut] = useState(false);
  const handleLogout = (): void => {
    if (hasUnsavedChanges()) setIsAskingToLogOut(true);
    else logout();
  };
  const handleConfirmLogout = (): void => {
    setIsAskingToLogOut(false);
    logout();
  };
  const handleOpenProfile = (): void => {
    void navigate(PROFILE_PATH);
  };

  if (!user) return null;

  const account = t('auth.account', { name: user.name });

  return (
    <>
      <AppHeaderAvatar
        badgeCount={badge?.count}
        initials={getInitials(user.name)}
        label={badge ? `${account}, ${badge.label}` : account}
        name={user.name}
      >
        <MenuItem icon={<UsersIcon />} onSelect={handleOpenProfile}>
          {t('auth.profile')}
        </MenuItem>
        {isKeptToProfile(user) ? null : children}
        <MenuItem disabled={isPending} icon={<ArrowLeftIcon />} onSelect={handleLogout}>
          {t('auth.logout')}
        </MenuItem>
      </AppHeaderAvatar>
      <UnsavedChangesDialog
        confirmLabel={t('auth.logoutUnsaved.confirm')}
        isOpen={isAskingToLogOut}
        onConfirm={handleConfirmLogout}
        onStay={() => setIsAskingToLogOut(false)}
        title={t('auth.logoutUnsaved.title')}
      />
    </>
  );
};
