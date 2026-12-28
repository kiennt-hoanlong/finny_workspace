import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { COMPANY_ROLES_HASH } from '@/features/role';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { getUserPath } from '../config';
import { composeCreatedText } from '../format';
import styles from './user.module.css';

import type { ICreatedUser } from '@finny/shared';

import type { IUserNotice } from '../types';

interface IUserCreatedDialogProps {
  created: ICreatedUser;
  onClose: () => void;
}

/**
 * The result of "Thêm người dùng" (FIN-01 UC 4.4, steps 5 and 6 of "add"). "Gán vai trò" opens the
 * roles of the new account; "Đóng" and Esc go back to the list under the dialog. A password that
 * was not mailed is said again on the account page, beside the button that issues another.
 */
export const UserCreatedDialog = ({ created, onClose }: IUserCreatedDialogProps) => {
  const { t } = useTranslation('user');
  const navigate = useNavigate();
  const text = composeCreatedText(created, t);

  const handleAssign = (): void => {
    const pathname = getUserPath(created.id);
    if (created.isMailed) {
      void navigate({ pathname, hash: COMPANY_ROLES_HASH });
      return;
    }
    // Opened at its top: the roles in view could leave the warning and its button out of it.
    const userNotices: IUserNotice[] = [{ tone: 'warning', text }];
    void navigate(pathname, { state: { userNotices } });
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{t('form.createdTitle')}</DialogTitle>
        <DialogDescription className={styles.wrapText}>{text}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('form.createdClose')}
        </Button>
        <Button onClick={handleAssign}>{t('form.createdAssignRoles')}</Button>
      </DialogFooter>
    </Dialog>
  );
};
