import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import {
  composeSentSampleEntry,
  useSampleEntryFieldErrors,
  useSampleEntryLines,
} from '../use-sample-entry-form';
import { SampleEntryCashFlowField } from './sample-entry-cash-flow';
import { SampleEntryFormFields } from './sample-entry-form-fields';
import { SampleEntryLinesEditor } from './sample-entry-lines-editor';
import styles from './sample-entry.module.css';

import type { ISampleEntry, ISampleEntryRef } from '@finny/shared';

import type { TSampleEntryFormValues } from '../schemas';
import type { ISentSampleEntry, TSampleEntryForm } from '../use-sample-entry-form';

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
  const [isAskingToLeave, setIsAskingToLeave] = useState(false);
  // What the last "Lưu" sent, so a refusal under a field goes once that field changes.
  const [sent, setSent] = useState<ISentSampleEntry | null>(null);
  const lineArray = useSampleEntryLines(form);
  const { errorOf, refusal } = useSampleEntryFieldErrors(form, error, sent);
  // Read during render so react-hook-form tracks it.
  const { isDirty } = form.formState;

  const handleSave = (values: TSampleEntryFormValues): void => {
    const lineIds = lineArray.fields.map(({ id }) => id);
    setSent(composeSentSampleEntry(form.getValues(), lineIds));
    onSave(values);
  };
  const handleCancel = (): void => {
    if (isDirty) setIsAskingToLeave(true);
    else onClose();
  };

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={handleCancel}>
        <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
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
            form={form}
            lineArray={lineArray}
            saveError={error}
            sent={sent}
          />
          {refusal ? <Callout title={refusal} tone="destructive" /> : null}
          <DialogFooter>
            <Button onClick={handleCancel} type="button" variant="outline">
              {t('action.cancel')}
            </Button>
            <Button disabled={isPending} type="submit">
              {t('action.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion
        isOpen={isAskingToLeave}
        onLeave={onClose}
        onStay={() => setIsAskingToLeave(false)}
      />
    </>
  );
};
