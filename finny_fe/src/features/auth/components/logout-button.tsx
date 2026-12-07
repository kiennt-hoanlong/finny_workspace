import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import { useLogoutMutation } from '../hooks';

export const LogoutButton = () => {
  const { t } = useTranslation('common');
  const { mutate, isPending } = useLogoutMutation();

  return (
    <Button disabled={isPending} onClick={() => mutate()} size="sm" variant="outline">
      {t('auth.logout')}
    </Button>
  );
};
