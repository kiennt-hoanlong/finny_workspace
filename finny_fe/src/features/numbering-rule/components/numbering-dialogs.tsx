import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { ConfirmQuestionDialog } from '@/features/approval';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  formatIsoAsVnDate,
  LockIcon,
} from '@mindra-ui';

import { useDeleteNumberingMutation } from '../hooks';
import { useNumberingErrorText } from '../use-numbering-error-text';
import { NumberingRuleDialog } from './numbering-rule-dialog';
import styles from './numbering-rule.module.css';

import type { INumberingRow, INumberingRuleView } from '@finny/shared';

import type { INumberingDone, TNumberingDialog } from '../types';

interface INumberingDialogsProps {
  dialog: TNumberingDialog | null;
  companyName: string;
  onClose: () => void;
  onDone: (done: INumberingDone) => void;
}

interface IDeleteQuestionProps {
  row: INumberingRow;
  rule: INumberingRuleView;
  onClose: () => void;
  onDone: (done: INumberingDone) => void;
}

/** Xóa (Xóa bước 1, 2): asked first, "Xóa" in red; a refusal (Xóa 2a) stays in the question. */
const DeleteNumberingQuestion = ({ row, rule, onClose, onDone }: IDeleteQuestionProps) => {
  const { t } = useTranslation('numberingRule');
  const errorText = useNumberingErrorText();
  const remove = useDeleteNumberingMutation((saved) =>
    onDone({ kind: 'delete', row, saved, input: null, rule }),
  );
  const name = row.voucherType?.name ?? t('journalName');
  const date = rule.effectiveFrom ? formatIsoAsVnDate(rule.effectiveFrom) : '';

  return (
    <ConfirmQuestionDialog
      isDestructive
      isOpen
      confirmLabel={t('action.delete')}
      consequence={t('confirm.deleteConsequence')}
      errorText={remove.error ? errorText(remove.error).text : null}
      isPending={remove.isPending}
      onCancel={onClose}
      question={t('confirm.deleteQuestion', { name, date })}
      onConfirm={() => {
        if (rule.id) remove.mutate(rule.id);
      }}
    />
  );
};

interface ILockedRuleDialogProps {
  row: INumberingRow;
  onClose: () => void;
}

/** Xóa 2a on a rule that gave numbers: told at once, with no question before it. */
const LockedNumberingDialog = ({ row, onClose }: ILockedRuleDialogProps) => {
  const { t } = useTranslation('numberingRule');
  const canUpdate = useWritePermission(EAuditModule.Fin02, EPermissionAction.Update);
  const name = row.voucherType?.name ?? t('journalName');
  const version = canUpdate ? 'update' : 'view';

  return (
    <Dialog open className={styles.dialog} onOpenChange={onClose}>
      <DialogHeader>
        <LockIcon aria-hidden="true" className={styles.blockedIcon} />
        <DialogTitle>{t('dialog.lockedDeleteTitle', { name })}</DialogTitle>
        <DialogDescription>
          {t(`error.${EApiErrorCode.NumberingRuleInUse}.${version}`)}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('action.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};

/** The dialog a press on the list opened. */
export const NumberingDialogs = ({
  dialog,
  companyName,
  onClose,
  onDone,
}: INumberingDialogsProps) => {
  if (dialog === null) return null;
  if (dialog.kind === 'delete' && dialog.rule.isLocked) {
    return <LockedNumberingDialog onClose={onClose} row={dialog.row} />;
  }
  if (dialog.kind === 'delete') {
    return (
      <DeleteNumberingQuestion
        onClose={onClose}
        onDone={onDone}
        row={dialog.row}
        rule={dialog.rule}
      />
    );
  }
  return (
    <NumberingRuleDialog
      companyName={companyName}
      mode={dialog.kind}
      onClose={onClose}
      row={dialog.row}
      onDone={(saved, input) =>
        onDone({ kind: dialog.kind, row: dialog.row, saved, input, rule: null })
      }
    />
  );
};
