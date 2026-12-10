import { useRef, useState } from 'react';

import { EAuditModule, EPartnerStatus, EPermissionAction } from '@finny/shared';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { Button, Callout, cn } from '@mindra-ui';

import { getBankAccountErrorText } from '../bank-account-format';
import {
  usePartnerBankAccountsQuery,
  useUpdatePartnerBankAccountMutation,
} from '../use-partner-bank-accounts';
import { AddPartnerBankAccountDialog } from './add-partner-bank-account-dialog';
import { DeletePartnerBankAccountDialog } from './delete-partner-bank-account-dialog';
import { EditPartnerBankAccountDialog } from './edit-partner-bank-account-dialog';
import styles from './partner-bank-account-card.module.css';
import { PartnerBankAccountContent } from './partner-bank-account-content';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartner, IPartnerBankAccount, IUpdatePartnerBankAccountInput } from '@finny/shared';

import type { IPartnerBankAccountRowActions } from '../types';

interface IPartnerBankAccountCardProps {
  partner: IPartner;
}

/**
 * Card "Tài khoản ngân hàng" of the partner page (design 4.5, P0-T17): the default account is
 * the one a payment fills in. A merged partner can no longer change, so its card only reads.
 * Otherwise a button shows to the user who holds its cell (QT-19 d, e; UC 4.5, 1a). The session
 * of an administrator lists no write cell of FIN-03 (FIN-03 §1), so they see no button. The
 * backend refuses a change (403) only when the cells changed after the session was read, and
 * each change shows that refusal. Under the accounts, the user who may add one reads how a number
 * changes: a saved one cannot (QT-27.2 b).
 */
export const PartnerBankAccountCard = ({ partner }: IPartnerBankAccountCardProps) => {
  const { t } = useTranslation('partner');
  const accounts = usePartnerBankAccountsQuery(partner.id);
  const update = useUpdatePartnerBankAccountMutation();
  const canUpdate = useWritePermission(EAuditModule.Fin03, EPermissionAction.Update);
  const canDelete = useWritePermission(EAuditModule.Fin03, EPermissionAction.Delete);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  /** The add dialog, while open: whether the partner had no account at all as it opened. */
  const [adding, setAdding] = useState<{ isFirstAccount: boolean } | null>(null);
  const [editing, setEditing] = useState<IPartnerBankAccount | null>(null);
  const [deleting, setDeleting] = useState<IPartnerBankAccount | null>(null);
  const isReadOnly = partner.status === EPartnerStatus.Merged;
  const canAdd = !isReadOnly && canUpdate;
  const hasRowActions = !isReadOnly && (canUpdate || canDelete);

  // "Đặt làm mặc định", "Ngừng dùng" and "Dùng lại" name the version of the row they were chosen
  // on: once someone else has saved the account, the change is refused (409 CHANGED_SINCE_READ)
  // and the list is read again, rather than the later click winning unseen.
  const handleUpdate = (
    account: IPartnerBankAccount,
    input: IUpdatePartnerBankAccountInput,
  ): void => {
    update.mutate({
      partnerId: partner.id,
      accountId: account.id,
      input: { ...input, expectedUpdatedAt: account.updatedAt },
    });
  };
  // A dialog starts another task: the failure of an earlier menu choice is old news by then.
  const clearUpdateError = (): void => {
    if (update.isError) update.reset();
  };
  const handleAdd = (): void => {
    clearUpdateError();
    // An inactive account counts too (QT-07 b). A list still on its way, or one that failed to
    // be read again, is not taken as empty.
    setAdding({ isFirstAccount: accounts.isSuccess && accounts.data.length === 0 });
  };
  // The row went, and with it the button the dialog would give the focus back to. Once the
  // dialog has closed, "Thêm tài khoản" takes the focus instead of the page.
  const handleDeleted = (): void => {
    flushSync(() => setDeleting(null));
    addButtonRef.current?.focus();
  };
  const rowActions: IPartnerBankAccountRowActions = {
    canUpdate,
    canDelete,
    isBusy: update.isPending,
    onEdit: (account) => {
      clearUpdateError();
      setEditing(account);
    },
    onUpdate: handleUpdate,
    onDelete: (account) => {
      clearUpdateError();
      setDeleting(account);
    },
  };
  const addButton = (
    <Button ref={addButtonRef} onClick={handleAdd} size="sm" variant="outline">
      {t('bank.add')}
    </Button>
  );

  return (
    <PartnerSectionCard
      isFlush
      actions={canAdd ? addButton : undefined}
      note={t('bank.note')}
      title={t('bank.title')}
    >
      {update.isError ? (
        <Callout className={styles.notice} title={t('bank.updateFailed')} tone="destructive">
          {getBankAccountErrorText(update.error, t)}
        </Callout>
      ) : null}
      <PartnerBankAccountContent
        actions={hasRowActions ? rowActions : undefined}
        partnerId={partner.id}
      />
      {/* Always there, for every user and status (QT-27.2 b, UC 4.5 step 2: "luôn có"). */}
      <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('bank.changeNumberHint')}</p>
      {adding ? (
        <AddPartnerBankAccountDialog
          isFirstAccount={adding.isFirstAccount}
          onClose={() => setAdding(null)}
          partnerId={partner.id}
        />
      ) : null}
      {editing ? (
        <EditPartnerBankAccountDialog
          account={editing}
          onClose={() => setEditing(null)}
          partnerId={partner.id}
        />
      ) : null}
      {deleting ? (
        <DeletePartnerBankAccountDialog
          account={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={handleDeleted}
          partnerId={partner.id}
        />
      ) : null}
    </PartnerSectionCard>
  );
};
