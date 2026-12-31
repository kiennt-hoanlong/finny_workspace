import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';
import { Button, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

import { useLogoutFailure } from '../hooks';

/**
 * Says why "Đăng xuất" did nothing: the logout could not be logged, so the session was not ended
 * (FIN-21 UC 4.1, E1). It goes wherever a logout can be pressed, and shows for any of them.
 */
export const LogoutFailureDialog = () => {
  const { t } = useTranslation('common');
  const { error, dismiss } = useLogoutFailure();

  if (!error) return null;

  return (
    <Dialog open onOpenChange={dismiss}>
      <DialogHeader>
        <DialogTitle>{t(getErrorTextKey(error))}</DialogTitle>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={dismiss}>{t('forbidden.close')}</Button>
      </DialogFooter>
    </Dialog>
  );
};
