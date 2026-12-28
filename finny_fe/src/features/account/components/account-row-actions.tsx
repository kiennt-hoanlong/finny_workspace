import { useState } from 'react';

import { EAuditModule, ECatalogStatus, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { Button } from '@mindra-ui';

import {
  useDeactivateAccountMutation,
  useDeleteAccountMutation,
  useReactivateAccountMutation,
} from '../hooks';
import { useAccountErrorText } from '../use-account-error-text';
import { AccountConfirmDialog } from './account-confirm-dialog';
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
  /** Its status changed: selected, on a filter that shows it (QT-93 a). */
  onMoved: (account: IAccountView) => void;
}

type TOpenDialog = 'add' | 'edit' | 'deactivate' | 'delete' | null;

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
}: IAccountRowActionsProps) => {
  const { t } = useTranslation('account');
  const errorText = useAccountErrorText();
  const [openDialog, setOpenDialog] = useState<TOpenDialog>(null);
  /**
   * The account as it was when "Sửa" was pressed: the list behind may read a newer one, which the
   * save must not overwrite unseen (mục 2.3 dòng 6).
   */
  const [edited, setEdited] = useState(account);
  const canCreate = useWritePermission(Fin02, EPermissionAction.Create);
  const canUpdate = useWritePermission(Fin02, EPermissionAction.Update);
  const canDelete = useWritePermission(Fin02, EPermissionAction.Delete);
  const done = (key: string, selectId: string | null, code = account.code): void => {
    setOpenDialog(null);
    onHold(null);
    onNotice(t(key, { code }), 'success');
    onSelect(selectId);
  };
  const moved = (key: string, saved: IAccountView): void => {
    setOpenDialog(null);
    onNotice(t(key, { code: saved.code }), 'success');
    onMoved(saved);
  };
  const deactivate = useDeactivateAccountMutation((saved) => moved('notice.deactivated', saved));
  const reactivate = useReactivateAccountMutation((saved) => moved('notice.reactivated', saved));
  const remove = useDeleteAccountMutation(() => done('notice.deleted', account.parentId));
  const isActive = account.status === ECatalogStatus.Active;
  const values = { code: account.code };

  const close = (): void => {
    deactivate.reset();
    remove.reset();
    setOpenDialog(null);
    onHold(null);
  };
  const openForm = (form: 'add' | 'edit'): void => {
    setEdited(account);
    onHold(account);
    setOpenDialog(form);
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
        <Button onClick={() => setOpenDialog('deactivate')} variant="outline">
          {t('action.deactivate')}
        </Button>
      ) : null}
      {canDelete && !isActive ? (
        <Button disabled={reactivate.isPending} onClick={handleReactivate} variant="outline">
          {t('action.reactivate')}
        </Button>
      ) : null}
      {canDelete ? (
        <Button onClick={() => setOpenDialog('delete')} variant="destructive">
          {t('action.delete')}
        </Button>
      ) : null}
      <AddAccountDialog
        isOpen={openDialog === 'add'}
        onAdded={(added) => done('notice.added', added.id, added.code)}
        onClose={close}
        parent={account}
      />
      <EditAccountDialog
        account={edited}
        isOpen={openDialog === 'edit'}
        onClose={close}
        onSaved={() => done('notice.saved', account.id)}
        parent={parent}
      />
      <AccountConfirmDialog
        confirmLabel={t('action.deactivate')}
        description={t('dialog.deactivateBody')}
        error={deactivate.error}
        isOpen={openDialog === 'deactivate'}
        isPending={deactivate.isPending}
        onClose={close}
        onConfirm={() => deactivate.mutate(account.id)}
        title={t('dialog.deactivateTitle', values)}
      />
      <AccountConfirmDialog
        isDestructive
        confirmLabel={t('action.delete')}
        description={t('dialog.deleteBody')}
        error={remove.error}
        isOpen={openDialog === 'delete'}
        isPending={remove.isPending}
        onClose={close}
        onConfirm={() => remove.mutate(account.id)}
        title={t('dialog.deleteTitle', values)}
      />
    </div>
  );
};
