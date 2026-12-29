import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { PasswordActionDialog } from '@/features/auth';
import { hasErrorCode } from '@/lib';
import { Button, cn, IconButton, Menu, MenuItem, MoreHorizontalIcon } from '@mindra-ui';

import { composeEmergencyLockQuestion } from '../format';
import { useEndSessions } from '../use-end-sessions';
import { useRemoveLarkLink } from '../use-remove-lark-link';
import { EditUserDialog } from './edit-user-dialog';
import { EndSessionsDialog } from './end-sessions-dialog';
import { LockUserDialog } from './lock-user-dialog';
import { RemoveLarkLinkDialogs } from './remove-lark-link-dialogs';
import { UnlockRefusal } from './unlock-refusal';
import styles from './user.module.css';

import type { IUserDetail } from '@finny/shared';

import type { TButtonVariant } from '@mindra-ui';

import type { useUserActions } from '../use-user-actions';

interface IUserActionButtonsProps {
  user: IUserDetail;
  actions: ReturnType<typeof useUserActions>;
}

interface IAccountAction {
  id: string;
  label: string;
  variant: TButtonVariant;
  run: () => void;
}

/** A tablet keeps this many actions as buttons; the ones before them fold into "…". */
const TABLET_BUTTONS = 2;

/**
 * The actions of the account page and their dialogs (FIN-01 Bảng 3.7). An action shows exactly
 * when the backend says the viewer may use it now (`user.actions`). A desktop shows each as a
 * button (Figma 736:330071); a tablet folds all but the last two into "…" (736:330321); a phone
 * folds them all (736:329265). The sentence that stands for "Mở khóa" on an account locked in an
 * emergency (M1b) is no action: it stays on the page at every width.
 */
export const UserActionButtons = ({ user, actions }: IUserActionButtonsProps) => {
  const { t } = useTranslation('user');
  const { t: tRole } = useTranslation('role');
  const { id, name, email } = user;
  const can = user.actions;
  const { reissue, lock, unlock, removeTempLock, emergencyLock } = actions;
  const [isEditing, setIsEditing] = useState(false);
  const endSessions = useEndSessions(user, actions.showNotices);
  const larkLink = useRemoveLarkLink(user, actions.showNotices);

  const offered: (IAccountAction | false)[] = [
    can.canEdit && {
      id: 'edit',
      label: t('action.edit'),
      variant: 'outline',
      run: () => setIsEditing(true),
    },
    can.canReissuePassword && {
      id: 'reissue',
      label: t('action.reissue'),
      variant: 'outline',
      run: () => reissue.ask(id),
    },
    can.canRemoveTempLock && {
      id: 'removeTempLock',
      label: t('action.removeTempLock'),
      variant: 'outline',
      run: removeTempLock.run,
    },
    can.canUnlock && {
      id: 'unlock',
      label: t('action.unlock'),
      variant: 'default',
      run: () => unlock.ask(id),
    },
    larkLink.canRemove && {
      id: 'removeLarkLink',
      label: t('action.removeLarkLink'),
      variant: 'outline',
      run: larkLink.ask,
    },
    endSessions.canEnd && {
      id: 'endSessions',
      label: tRole('endSessions.action'),
      variant: 'outline',
      run: endSessions.ask,
    },
    can.canLock && { id: 'lock', label: t('action.lock'), variant: 'destructive', run: lock.ask },
    can.canEmergencyLock && {
      id: 'emergencyLock',
      label: t('action.emergencyLock'),
      variant: 'destructive',
      run: () => emergencyLock.ask(id),
    },
  ];
  const list = offered.filter((action): action is IAccountAction => action !== false);
  const folded = list.length > TABLET_BUTTONS ? list.slice(0, -TABLET_BUTTONS) : [];
  const isResigned = hasErrorCode(unlock.dialog.error, EApiErrorCode.UserResigned);

  const renderMenu = (items: IAccountAction[], className?: string) =>
    items.length === 0 ? null : (
      <div className={className}>
        <Menu
          align="end"
          trigger={
            <IconButton aria-label={t('detail.moreActions')} variant="outline">
              <MoreHorizontalIcon />
            </IconButton>
          }
        >
          {items.map((action) => (
            <MenuItem key={action.id} onSelect={action.run}>
              {action.label}
            </MenuItem>
          ))}
        </Menu>
      </div>
    );

  return (
    <>
      <div className={styles.detailControls}>
        {can.isUnlockByDocumentOnly ? (
          <p className={cn(styles.unlockNote, 'mindra-text-sm-regular')}>
            {t('unlock.byDocumentOnly')}
          </p>
        ) : null}
        {renderMenu(list, styles.phoneMenu)}
        {renderMenu(folded, styles.tabletMenu)}
        <div aria-label={t('detail.actions')} className={styles.detailActions} role="group">
          {list.map((action) => (
            <Button
              key={action.id}
              className={cn(folded.includes(action) && styles.desktopOnly)}
              disabled={action.id === 'removeTempLock' && removeTempLock.isPending}
              onClick={action.run}
              variant={action.variant}
            >
              {action.label}
            </Button>
          ))}
        </div>
      </div>
      <EditUserDialog
        isOpen={isEditing}
        onClose={() => setIsEditing(false)}
        onSaved={actions.showNotices}
        user={user}
      />
      <LockUserDialog
        isOpen={lock.isAsked}
        isPending={lock.isPending}
        onCancel={lock.cancel}
        onConfirm={lock.confirm}
        user={user}
      />
      <RemoveLarkLinkDialogs name={name} removal={larkLink} />
      <EndSessionsDialog
        isOpen={endSessions.isAsked}
        isPending={endSessions.isPending}
        onCancel={endSessions.cancel}
        onConfirm={endSessions.confirm}
        user={user}
      />
      <PasswordActionDialog
        {...reissue.dialog}
        description={t('reissue.confirm', { name, email })}
        title={t('action.reissue')}
      />
      <PasswordActionDialog
        {...unlock.dialog}
        description={t('unlock.confirm', { name, email })}
        refusal={isResigned ? <UnlockRefusal user={user} /> : undefined}
        title={t('unlock.title')}
      />
      <PasswordActionDialog
        {...emergencyLock.dialog}
        description={composeEmergencyLockQuestion(user, t)}
        submitVariant="destructive"
        title={t('action.emergencyLock')}
      />
    </>
  );
};
