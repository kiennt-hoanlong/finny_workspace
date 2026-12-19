import { EApprovalRequestKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog } from '@/features/approval';
import { Button, Callout, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

import { getRowAfterRemoval } from '../cash-source-view';
import { useCashSourceOptionsQuery, useDeleteCashSourceMutation } from '../hooks';
import { useCashSourceErrorText } from '../use-cash-source-error-text';
import { AddCashSourceDialog, EditCashSourceDialog } from './cash-source-form-dialog';
import { CashSourceRequestSend } from './cash-source-request-send';
import { CustodianDialog } from './custodian-dialog';

import type { ICashSource } from '@finny/shared';

import type { TCashSourceDialog } from '../use-cash-source-actions';

interface ICashSourceDialogsProps {
  dialog: TCashSourceDialog | null;
  rows: ICashSource[];
  onClose: () => void;
  /** The write is done: its sentence (a key of Bảng 3.2 row 15), and the row to select. */
  onDone: (key: string, code: string, selectedId: string | null) => void;
}

/** "Thêm nguồn tiền" once the accounts and custodians are read; a failed read says so. */
const AddCashSourceGate = ({
  onClose,
  onDone,
}: Omit<ICashSourceDialogsProps, 'dialog' | 'rows'>) => {
  const { t } = useTranslation('cashSource');
  const errorText = useCashSourceErrorText();
  const options = useCashSourceOptionsQuery();

  if (options.data) {
    return (
      <AddCashSourceDialog
        onClose={onClose}
        onSent={({ source }) => onDone('notice.sent.CASH_SOURCE_CREATE', source.code, source.id)}
        options={options.data}
      />
    );
  }
  if (!options.error) return null;
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{t('dialog.addTitle')}</DialogTitle>
      </DialogHeader>
      <Callout title={errorText(options.error)} tone="destructive" />
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('action.cancel')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};

/** "Xóa" (luồng sửa bước 4): asked first, "Xóa" in red; a refusal stays in the question. */
const DeleteCashSourceQuestion = ({
  source,
  rows,
  onClose,
  onDone,
}: Omit<ICashSourceDialogsProps, 'dialog'> & { source: ICashSource }) => {
  const { t } = useTranslation('cashSource');
  const errorText = useCashSourceErrorText();
  const remove = useDeleteCashSourceMutation(() =>
    onDone('notice.deleted', source.code, getRowAfterRemoval(rows, source.id)),
  );

  return (
    <ConfirmQuestionDialog
      isDestructive
      isOpen
      confirmLabel={t('action.delete')}
      consequence={t('dialog.deleteConsequence')}
      errorText={remove.error ? errorText(remove.error) : null}
      isPending={remove.isPending}
      onCancel={onClose}
      onConfirm={() => remove.mutate(source.id)}
      question={t('dialog.deleteQuestion', { code: source.code })}
    />
  );
};

/** The dialog a press on the list opened, and the sentence of each when it is done. */
export const CashSourceDialogs = ({ dialog, rows, onClose, onDone }: ICashSourceDialogsProps) => {
  if (dialog === null) return null;
  if (dialog.kind === 'add') return <AddCashSourceGate onClose={onClose} onDone={onDone} />;
  const { source } = dialog;
  const sent = (kind: EApprovalRequestKind) => () =>
    onDone(`notice.sent.${kind}`, source.code, source.id);

  switch (dialog.kind) {
    case 'edit':
      return (
        <EditCashSourceDialog
          onClose={onClose}
          onSaved={() => onDone('notice.saved', source.code, source.id)}
          source={source}
        />
      );
    case 'custodian':
      return (
        <CustodianDialog
          onClose={onClose}
          onSent={sent(EApprovalRequestKind.CashSourceCustodianChange)}
          source={source}
        />
      );
    case 'deactivate':
    case 'reactivate': {
      const kind =
        dialog.kind === 'deactivate'
          ? EApprovalRequestKind.CashSourceDeactivate
          : EApprovalRequestKind.CashSourceReactivate;
      return (
        <CashSourceRequestSend kind={kind} onCancel={onClose} onSent={sent(kind)} source={source} />
      );
    }
    default:
      return (
        <DeleteCashSourceQuestion onClose={onClose} onDone={onDone} rows={rows} source={source} />
      );
  }
};
