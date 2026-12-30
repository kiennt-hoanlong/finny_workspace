import { useRef, useState } from 'react';

import { EAuditModule, EPartnerStatus, EPermissionAction } from '@finny/shared';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { Button, Callout, cn } from '@mindra-ui';

import { getAddedAccountLock } from '../bank-account-format';
import { usePartnerBankAccountChange } from '../use-partner-bank-account-change';
import { usePartnerBankAccountsQuery } from '../use-partner-bank-accounts';
import { AddPartnerBankAccountDialog } from './add-partner-bank-account-dialog';
import { DeactivatePartnerBankAccountDialog } from './deactivate-partner-bank-account-dialog';
import { DeletePartnerBankAccountDialog } from './delete-partner-bank-account-dialog';
import { EditPartnerBankAccountDialog } from './edit-partner-bank-account-dialog';
import styles from './partner-bank-account-card.module.css';
import { PartnerBankAccountContent } from './partner-bank-account-content';
import { PartnerRevealButton } from './partner-reveal-button';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartner, IPartnerBankAccount } from '@finny/shared';

import type { IPartnerBankAccountRowActions, TDefaultAccountLock } from '../types';
import type { IPartnerNumberReveal } from '../use-partner-number-reveal';

interface IPartnerBankAccountCardProps {
  partner: IPartner;
  /** "Hiện" of the page: the account numbers of a person come masked (QT-34). */
  reveal: IPartnerNumberReveal;
}

/**
 * Card "Tài khoản ngân hàng" of the partner page (design 4.5, P0-T17): the default account is
 * the one a payment fills in. A merged partner can no longer change, so its card only reads.
 * Otherwise a button shows to the user who holds its cell (QT-19 d, e; UC 4.5, 1a). The session
 * of an administrator lists no write cell of FIN-03 (FIN-03 §1), so they see no button. The
 * backend refuses a change (403) only when the cells changed after the session was read, and
 * each change shows that refusal. Under the accounts, the user who may add one reads how a number
 * changes: a saved one cannot (QT-27.2 b). "Hiện" shows the numbers of a person, a merged one's too
 * (UC 4.3, 1a).
 */
export const PartnerBankAccountCard = ({ partner, reveal }: IPartnerBankAccountCardProps) => {
  const { t } = useTranslation('partner');
  const accounts = usePartnerBankAccountsQuery(partner.id);
  const { change, isChanging, errorText, clearError } = usePartnerBankAccountChange(partner.id);
  const canUpdate = useWritePermission(EAuditModule.Fin03, EPermissionAction.Update);
  const canDelete = useWritePermission(EAuditModule.Fin03, EPermissionAction.Delete);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  /** The add dialog, while open: why the account added is the default anyway, as it opened. */
  const [adding, setAdding] = useState<{ defaultLock?: TDefaultAccountLock } | null>(null);
  const [editing, setEditing] = useState<IPartnerBankAccount | null>(null);
  const [deactivating, setDeactivating] = useState<IPartnerBankAccount | null>(null);
  const [deleting, setDeleting] = useState<IPartnerBankAccount | null>(null);
  const isReadOnly = partner.status === EPartnerStatus.Merged;
  const canAdd = !isReadOnly && canUpdate;
  const hasRowActions = !isReadOnly && (canUpdate || canDelete);
  const hasNumbers = accounts.data !== undefined && accounts.data.length > 0;

  const handleAdd = (): void => {
    clearError();
    // A list still on its way, or one that failed to be read again, tells nothing: neither that
    // the partner has no account nor that it has no default one.
    setAdding({ defaultLock: accounts.isSuccess ? getAddedAccountLock(accounts.data) : undefined });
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
    isBusy: isChanging,
    onEdit: (account) => {
      clearError();
      setEditing(account);
    },
    onChange: change,
    onDeactivate: (account) => {
      clearError();
      setDeactivating(account);
    },
    onDelete: (account) => {
      clearError();
      setDeleting(account);
    },
  };
  const buttons = (
    <>
      {reveal.canReveal && hasNumbers ? (
        <PartnerRevealButton field={t('bank.column.accountNo')} reveal={reveal} />
      ) : null}
      {canAdd ? (
        <Button ref={addButtonRef} onClick={handleAdd} size="sm" variant="outline">
          {t('bank.add')}
        </Button>
      ) : null}
    </>
  );

  return (
    <PartnerSectionCard isFlush actions={buttons} note={t('bank.note')} title={t('bank.title')}>
      {errorText ? (
        <Callout className={styles.notice} title={t('bank.updateFailed')} tone="destructive">
          {errorText}
        </Callout>
      ) : null}
      <PartnerBankAccountContent
        actions={hasRowActions ? rowActions : undefined}
        partnerId={partner.id}
        revealed={reveal.shown}
      />
      {/* Always there, for every user and status (QT-27.2 b, UC 4.5 step 2: "luôn có"). */}
      <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('bank.changeNumberHint')}</p>
      {adding ? (
        <AddPartnerBankAccountDialog
          defaultLock={adding.defaultLock}
          // Its row comes masked, under an "Ẩn" that would say otherwise.
          onAdded={reveal.hide}
          onClose={() => setAdding(null)}
          partner={partner}
        />
      ) : null}
      {editing ? (
        <EditPartnerBankAccountDialog
          account={editing}
          onClose={() => setEditing(null)}
          partnerId={partner.id}
        />
      ) : null}
      {deactivating ? (
        <DeactivatePartnerBankAccountDialog
          account={deactivating}
          onClose={() => setDeactivating(null)}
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
