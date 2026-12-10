import { useState } from 'react';

import { EPartnerStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Button, Callout } from '@mindra-ui';

import { getBankAccountErrorText } from '../bank-account-format';
import { useUpdatePartnerBankAccountMutation } from '../use-partner-bank-accounts';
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
 */
export const PartnerBankAccountCard = ({ partner }: IPartnerBankAccountCardProps) => {
  const { t } = useTranslation('partner');
  const update = useUpdatePartnerBankAccountMutation();
  const [isAdding, setIsAdding] = useState(false);
  const [editing, setEditing] = useState<IPartnerBankAccount | null>(null);
  const [deleting, setDeleting] = useState<IPartnerBankAccount | null>(null);
  const isReadOnly = partner.status === EPartnerStatus.Merged;

  const handleUpdate = (
    account: IPartnerBankAccount,
    input: IUpdatePartnerBankAccountInput,
  ): void => {
    update.mutate({ partnerId: partner.id, accountId: account.id, input });
  };
  const rowActions: IPartnerBankAccountRowActions = {
    isBusy: update.isPending,
    onEdit: setEditing,
    onUpdate: handleUpdate,
    onDelete: setDeleting,
  };
  const addButton = (
    <Button onClick={() => setIsAdding(true)} size="sm" variant="outline">
      {t('bank.add')}
    </Button>
  );

  return (
    <PartnerSectionCard
      isFlush
      actions={isReadOnly ? undefined : addButton}
      note={t('bank.note')}
      title={t('bank.title')}
    >
      {update.isError ? (
        <Callout className={styles.notice} title={t('bank.updateFailed')} tone="destructive">
          {getBankAccountErrorText(update.error, t)}
        </Callout>
      ) : null}
      <PartnerBankAccountContent
        actions={isReadOnly ? undefined : rowActions}
        partnerId={partner.id}
      />
      {isAdding ? (
        <AddPartnerBankAccountDialog onClose={() => setIsAdding(false)} partnerId={partner.id} />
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
          partnerId={partner.id}
        />
      ) : null}
    </PartnerSectionCard>
  );
};
