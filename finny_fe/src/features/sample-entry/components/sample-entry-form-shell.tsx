import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useFocusAfterSend, useFormLeave } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { useSampleEntryFieldErrors, useSampleEntryLines } from '../use-sample-entry-form';
import { SampleEntryCashFlowField } from './sample-entry-cash-flow';
import { SampleEntryFormFields } from './sample-entry-form-fields';
import { SampleEntryLinesEditor } from './sample-entry-lines-editor';
import styles from './sample-entry.module.css';

import type { ISampleEntry, ISampleEntryRef } from '@finny/shared';

import type { TSampleEntryFormValues } from '../schemas';
import type { TSampleEntryForm, TSentSampleEntry } from '../use-sample-entry-form';

export interface ISampleEntryChoices {
  accounts: ISampleEntryRef[];
  voucherTypes: ISampleEntryRef[];
  expenseItems: ISampleEntryRef[];
}

interface ISampleEntryFormShellProps {
  title: string;
  form: TSampleEntryForm;
  /** `null` on "Thêm nghiệp vụ mẫu". */
  entry: ISampleEntry | null;
  choices: ISampleEntryChoices;
  /** Bảng 4.11a dòng 1: a preloaded or used entry keeps its code (issue #59). */
  isCodeLocked: boolean;
  isPending: boolean;
  /** The last refusal of "Lưu": under its field, or above the buttons. */
  error: unknown;
  onSave: (values: TSampleEntryFormValues) => void;
  onClose: () => void;
}

/**
 * The dialog of "Thêm nghiệp vụ mẫu" (Figma a1) and of "Sửa" in its layout: Bảng 4.11a, the lines
 * of Bảng 4.11b, "Hủy" and "Lưu". "Hủy" or Esc with data typed asks first (QT-93 i).
 */
export const SampleEntryFormShell = ({
  title,
  form,
  entry,
  choices,
  isCodeLocked,
  isPending,
  error,
  onSave,
  onClose,
}: ISampleEntryFormShellProps) => {
  const { t } = useTranslation('sampleEntry');
  // What the last "Lưu" sent, so a refusal under a field goes once that field changes.
  const [sent, setSent] = useState<TSentSampleEntry | null>(null);
  // The lines that "Lưu" checked, by the id each keeps until it is removed.
  const [checkedLineIds, setCheckedLineIds] = useState<ReadonlySet<string>>(new Set());
  // The form refused the last "Lưu" itself: what the backend said before is no longer about it.
  const [isRefusedHere, setIsRefusedHere] = useState(false);
  const lineArray = useSampleEntryLines(form);
  const { errorOf, refusal } = useSampleEntryFieldErrors(form, error, sent);
  // Read during render so react-hook-form tracks it.
  const { isDirty } = form.formState;
  const leaving = useFormLeave({ isDirty, onClose });

  const markChecked = (isRefused: boolean): void => {
    setCheckedLineIds(new Set(lineArray.fields.map(({ id }) => id)));
    setIsRefusedHere(isRefused);
  };
  const handleSave = (values: TSampleEntryFormValues): void => {
    const { code, name } = form.getValues();
    setSent({ code, name });
    markChecked(false);
    onSave(values);
  };
  useFocusAfterSend(isPending);

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
        <form
          noValidate
          className={styles.dialogForm}
          onSubmit={form.handleSubmit(handleSave, () => markChecked(true))}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{t('dialog.addDescription')}</DialogDescription>
          </DialogHeader>
          <SampleEntryFormFields
            errorOf={errorOf}
            expenseItems={choices.expenseItems}
            form={form}
            isCodeLocked={isCodeLocked}
            voucherTypes={choices.voucherTypes}
          />
          <SampleEntryCashFlowField entry={entry} form={form} />
          <SampleEntryLinesEditor
            accounts={choices.accounts}
            checkedLineIds={checkedLineIds}
            form={form}
            lineArray={lineArray}
          />
          {refusal && !isRefusedHere ? <Callout title={refusal} tone="destructive" /> : null}
          <DialogFooter>
            <Button onClick={leaving.requestClose} type="button" variant="outline">
              {t('action.cancel')}
            </Button>
            <Button disabled={isPending} type="submit">
              {t('action.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
