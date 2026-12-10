import { useTranslation } from 'react-i18next';

import { AppHeaderAvatar, ArrowLeftIcon, MenuItem } from '@mindra-ui';

import { useLogoutMutation, useSessionQuery } from '../hooks';

/** "TA" for "Trần An", "NB" for "Nguyễn Văn Bình": the first letters of the first and last words. */
const getInitials = (name: string): string => {
  const words = name.trim().split(/\s+/);
  const ends = words.length > 1 ? [words.at(0), words.at(-1)] : words;
  return ends
    .map((word = '') => word.charAt(0))
    .join('')
    .toLocaleUpperCase();
};

/**
 * Figma "Account Trigger" with "Menu / Tài khoản": the signed-in user's initials, opening their
 * name and the logout. The profile, password and settings items come with those features.
 */
export const UserMenu = () => {
  const { t } = useTranslation('common');
  const { data: user } = useSessionQuery();
  const { mutate: logout, isPending } = useLogoutMutation();

  if (!user) return null;

  return (
    <AppHeaderAvatar
      initials={getInitials(user.name)}
      label={t('auth.account', { name: user.name })}
      name={user.name}
    >
      <MenuItem disabled={isPending} icon={<ArrowLeftIcon />} onSelect={() => logout()}>
        {t('auth.logout')}
      </MenuItem>
    </AppHeaderAvatar>
  );
};
