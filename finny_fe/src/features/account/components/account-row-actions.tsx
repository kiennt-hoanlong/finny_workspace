import { EAuditModule, ECatalogStatus, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { useOpenDialog } from '@/lib';
import { Button } from '@mindra-ui';

import { useReactivateAccountMutation } from '../hooks';
import { useAccountErrorText } from '../use-account-error-text';
import { DeactivateAccountQuestion, DeleteAccountQuestion } from './account-confirm-dialog';
import { AddAccountDialog, EditAccountDialog } from './account-form-dialog';
import styles from './account.module.css';

import type { IAccountView } from '@finny/shared';

interface IAccountRowActionsProps {
  account: IAccountView;
  parent: IAccountView | undefined;
  /** Kept on screen while a form on it is open; `null` once it closes. */
  onHold: (account: IAccountView | null) => void;
  /** A sentence of what was done, in the corner, or why it was refused, over the tree. */
  onNotice: (text: string, tone: 'success' | 'destructive') => void;
  onSelect: (id: string | null) => void;
  /** The account may leave the tree, and this with it, before a write is answered. */
  isPageThere: () => boolean;
  /** Its status changed: selected, on a filter that shows it (QT-93 a). */
  onMoved: (account: IAccountView) => void;
}

interface IOpenDialog {
  kind: 'add' | 'edit' | 'deactivate' | 'delete';
  /**
   * The account as it was when the button was pressed: the list behind may read a newer one, which
   * the save must not overwrite unseen (mục 2.3 dòng 6).
   */
  account: IAccountView;
}

const { Fin02 } = EAuditModule;

/**
 * The buttons of the selected account (UC 4.2). Each shows only with its cell of FIN-02 at an
 * active working company (QT-16.2): Create adds a child to an active account, Update edits, Delete
 * deactivates, reactivates ("Dùng lại" beside "Ngừng dùng") and deletes.
 */
export const AccountRowActions = ({
  account,
  parent,
  onHold,
  onNotice,
  onSelect,
  onMoved,
  isPageThere,
}: IAccountRowActionsProps) => {
  const { t } = useTranslation('account');
  const errorText = useAccountErrorText();
  const opened = useOpenDialog<IOpenDialog>(isPageThere);
  const { dialog } = opened;
  const canCreate = useWritePermission(Fin02, EPermissionAction.Create);
  const canUpdate = useWritePermission(Fin02, EPermissionAction.Update);
  const canDelete = useWritePermission(Fin02, EPermissionAction.Delete);
  const done = (key: string, selectId: string | null, code = account.code): void => {
    onNotice(t(key, { code }), 'success');
    if (!opened.finish()) return;
    onHold(null);
    onSelect(selectId);
  };
  const reactivate = useReactivateAccountMutation((saved) => {
    onNotice(t('notice.reactivated', { code: saved.code }), 'success');
    if (opened.isClear()) onMoved(saved);
  });
  const isActive = account.status === ECatalogStatus.Active;

  const close = (): void => {
    onHold(null);
    opened.close();
  };
  const openForm = (form: 'add' | 'edit'): void => {
    onHold(account);
    opened.open({ kind: form, account });
  };
  const handleReactivate = (): void =>
    reactivate.mutate(account.id, {
      onError: (error) => onNotice(errorText(error), 'destructive'),
    });

  return (
    <div className={styles.actions}>
      {canCreate && isActive ? (
        <Button onClick={() => openForm('add')}>{t('action.add')}</Button>
      ) : null}
      {canUpdate ? (
        <Button
          disabled={account.parentId !== null && !parent}
          onClick={() => openForm('edit')}
          variant="outline"
        >
          {t('action.edit')}
        </Button>
      ) : null}
      {canDelete && isActive ? (
        <Button onClick={() => opened.open({ kind: 'deactivate', account })} variant="outline">
          {t('action.deactivate')}
        </Button>
      ) : null}
      {canDelete && !isActive ? (
        <Button disabled={reactivate.isPending} onClick={handleReactivate} variant="outline">
          {t('action.reactivate')}
        </Button>
      ) : null}
      {canDelete ? (
        <Button onClick={() => opened.open({ kind: 'delete', account })} variant="destructive">
          {t('action.delete')}
        </Button>
      ) : null}
      <AddAccountDialog
        isOpen={dialog?.kind === 'add'}
        onAdded={(added) => done('notice.added', added.id, added.code)}
        onClose={close}
        parent={account}
      />
      {dialog?.kind === 'edit' ? (
        <EditAccountDialog
          isOpen
          account={dialog.account}
          onClose={close}
          onSaved={() => done('notice.saved', account.id)}
          parent={parent}
        />
      ) : null}
      {dialog?.kind === 'deactivate' ? (
        <DeactivateAccountQuestion
          account={account}
          onClose={close}
          onDone={(saved) => {
            onNotice(t('notice.deactivated', { code: saved.code }), 'success');
            if (opened.finish()) onMoved(saved);
          }}
        />
      ) : null}
      {dialog?.kind === 'delete' ? (
        <DeleteAccountQuestion
          account={account}
          onClose={close}
          onDone={() => done('notice.deleted', account.parentId)}
        />
      ) : null}
    </div>
  );
};
