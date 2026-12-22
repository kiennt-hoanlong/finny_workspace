import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog } from '@/features/approval';
import { formatIsoAsVnDate } from '@mindra-ui';

import { useDeleteNumberingMutation } from '../hooks';
import { useNumberingErrorText } from '../use-numbering-error-text';
import { NumberingRuleDialog } from './numbering-rule-dialog';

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

/** The dialog a press on the list opened. */
export const NumberingDialogs = ({
  dialog,
  companyName,
  onClose,
  onDone,
}: INumberingDialogsProps) => {
  if (dialog === null) return null;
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
