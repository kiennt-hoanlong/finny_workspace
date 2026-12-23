import { useState } from 'react';

import { ENumberResetCycle } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog, LeaveFormQuestion } from '@/features/approval';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  formatIsoAsVnDate,
} from '@mindra-ui';

import { useNumberingRuleForm } from '../use-numbering-rule-form';
import { useNumberingRuleWrite } from '../use-numbering-rule-write';
import { NumberingRuleFields } from './numbering-rule-fields';
import { NumberingRuleHead } from './numbering-rule-head';
import styles from './numbering-rule.module.css';
import { NumberingSampleCallout } from './numbering-sample-callout';

import type { INumberingRow, INumberingRuleInput } from '@finny/shared';

import type { TNumberingRuleMode } from '../types';

const formatAsked = (input: INumberingRuleInput | null): string =>
  input ? formatIsoAsVnDate(input.effectiveFrom) : '';

interface INumberingRuleDialogProps {
  row: INumberingRow;
  mode: TNumberingRuleMode;
  companyName: string;
  onClose: () => void;
  /** Saved: the row as the backend left it, and what was sent. */
  onDone: (saved: INumberingRow, input: INumberingRuleInput) => void;
}

/**
 * Thiết lập (4.17 bước 2 to 6, Thiết lập số bút toán) and Đổi từ ngày (Đổi từ ngày bước 1 to 3):
 * the ways and the latest number for a voucher type, the fields of Bảng 4.17a and the sample
 * number. Đổi từ ngày checks, then asks; "Không" keeps the dialog as typed (QT-93 d). "Hủy" or Esc with
 * data typed asks first (QT-93 i).
 */
export const NumberingRuleDialog = ({
  row,
  mode,
  companyName,
  onClose,
  onDone,
}: INumberingRuleDialogProps) => {
  const { t } = useTranslation('numberingRule');
  const ruleForm = useNumberingRuleForm(row, mode);
  const { form, isChange, composeInput } = ruleForm;
  const write = useNumberingRuleWrite(ruleForm, onDone);
  const [isAskingToLeave, setIsAskingToLeave] = useState(false);
  const [asking, setAsking] = useState<INumberingRuleInput | null>(null);
  const typeName = row.voucherType?.name ?? null;
  const titleName = typeName ?? t('journalRow');
  const sentenceName = typeName ?? t('journalName');
  const cycle = row.rules[0]?.resetCycle ?? ENumberResetCycle.Yearly;
  const changeDescription =
    row.lastIssuedNumber === null
      ? t(`dialog.changeDescription.${cycle}`)
      : t(`dialog.changeDescriptionIssued.${cycle}`, { number: row.lastIssuedNumber });

  const handleCancel = (): void => {
    if (form.formState.isDirty) setIsAskingToLeave(true);
    else onClose();
  };
  const handleSave = form.handleSubmit((values) => {
    const input = composeInput(values);
    if (isChange) write.check(input, () => setAsking(input));
    else write.send(input);
  });

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={handleCancel}>
        <form noValidate className={styles.dialogForm} onSubmit={handleSave}>
          <DialogHeader>
            <DialogTitle>
              {isChange
                ? t('dialog.changeTitle', { name: titleName })
                : t('dialog.setupTitle', { name: titleName })}
            </DialogTitle>
            <DialogDescription>
              {isChange
                ? changeDescription
                : t(typeName === null ? 'dialog.journalDescription' : 'dialog.setupDescription')}
            </DialogDescription>
          </DialogHeader>
          <NumberingRuleHead companyName={companyName} row={row} ruleForm={ruleForm} />
          <NumberingRuleFields isJournal={typeName === null} ruleForm={ruleForm} />
          <NumberingSampleCallout
            companyName={companyName}
            ruleForm={ruleForm}
            typeName={typeName === null ? null : sentenceName}
          />
          {write.refusal ? <Callout title={write.refusal} tone="destructive" /> : null}
          <DialogFooter>
            <Button onClick={handleCancel} type="button" variant="outline">
              {t('action.cancel')}
            </Button>
            <Button disabled={write.isPending} type="submit">
              {t('action.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <ConfirmQuestionDialog
        confirmLabel={t('action.changeFromDate')}
        consequence={t('confirm.changeConsequence', { date: formatAsked(asking) })}
        isOpen={asking !== null}
        isPending={write.isPending}
        onCancel={() => setAsking(null)}
        question={t('confirm.changeQuestion', { name: sentenceName, date: formatAsked(asking) })}
        onConfirm={() => {
          if (asking) write.send(asking, () => setAsking(null));
        }}
      />
      <LeaveFormQuestion
        isOpen={isAskingToLeave}
        onLeave={onClose}
        onStay={() => setIsAskingToLeave(false)}
      />
    </>
  );
};
