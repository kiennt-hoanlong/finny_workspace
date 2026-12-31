import { EEmployeeWarning } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useFormLeave } from '@/lib';
import {
  Button,
  Callout,
  DateInput,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
} from '@mindra-ui';

import { readFieldMessages } from '../format';
import { useSaveResignationMutation } from '../hooks';
import { resignationFormSchema } from '../schemas';
import styles from './employee.module.css';
import { ResignationWarning } from './resignation-warning';
import { useRefusalText } from './use-refusal-text';
import { useWarnedSave } from './use-warned-save';

import type { IEmployeeDetail } from '@finny/shared';

import type { TResignationFormValues } from '../schemas';

interface IResignationDialogProps {
  employee: IEmployeeDetail;
  /** "Sửa ngày nghỉ việc" rather than "Ghi nhận nghỉ việc". */
  isChange: boolean;
  /** `updatedAt` of the record the dialog was opened on. */
  updatedAt: string;
  onClose: () => void;
  onSaved: (date: string) => void;
}

/**
 * "Ghi nhận nghỉ việc" (Figma 739:102431) and "Sửa ngày nghỉ việc" in the same dialog. The questions
 * of N1c, step 2 and step 3 show in the dialog, in the warning box Figma draws for the advance (N2).
 * Its way back leads to the date and leaves nothing: "Sửa lại" for the far date of N1c, which is a
 * choice, "Không" for the two questions (mục 6 dòng 19 d).
 */
export const ResignationDialog = ({
  employee,
  isChange,
  updatedAt,
  onClose,
  onSaved,
}: IResignationDialogProps) => {
  const { t } = useTranslation('employee');
  const refusal = useRefusalText({ isForm: true });
  const warned = useWarnedSave();
  const save = useSaveResignationMutation();
  const form = useForm<TResignationFormValues>({
    resolver: zodResolver(resignationFormSchema),
    defaultValues: { date: employee.resignationDate ?? '' },
  });
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose });
  const refusedDate = readFieldMessages(save.error).find(({ field }) => field === 'date');
  const ownError = form.formState.errors.date?.message;
  const label = t('resignation.date');
  // MSG-CHUNG-16, told by the form; any other sentence is the backend's.
  const dateError = ownError
    ? t(ownError, { field: label })
    : refusedDate && t(refusedDate.key, { label, mention: refusedDate.mentions.join(', ') });

  const send = (date: string, acknowledged: EEmployeeWarning[]): void =>
    save.mutate(
      { id: employee.id, isChange, input: { date, acknowledged, updatedAt } },
      {
        onSuccess: () => {
          onSaved(date);
          onClose();
        },
        onError: (error) => {
          warned.take(error);
        },
      },
    );

  const submit = (acknowledge: (date: string) => EEmployeeWarning[]) =>
    form.handleSubmit(
      ({ date }) => send(date, acknowledge(date)),
      () => {
        // What was said of the date before is about another one.
        warned.reset();
        save.reset();
      },
    );
  const askAgain = (): EEmployeeWarning[] => {
    warned.reset();
    return [];
  };
  const sendFirst = submit(askAgain);
  // Typed over while a warning shows, the date is another one: it is asked about from the start.
  const sendAccepted = submit((date) =>
    date === save.variables?.input.date ? warned.accept() : askAgain(),
  );

  // Step 2 is a question ("Vẫn ghi nhận", "Không"), and so is step 3 ("Vẫn lưu", "Không").
  const isReminded = warned.warning?.code === EEmployeeWarning.ResignationReminders;
  const isDateDoubted = warned.warning?.code === EEmployeeWarning.ResignationDateFar;
  // The warning is a choice of its own: Esc is its way back too (dòng 19 f).
  const leaveWarning = (): void => {
    warned.reset();
    save.reset();
  };
  const goBack = warned.warning ? leaveWarning : leaving.requestClose;
  const warnedBackLabel = isDateDoubted ? 'action.fixAgain' : 'action.no';
  const backLabel = warned.warning ? warnedBackLabel : 'action.cancel';
  const refusalText = warned.warning || dateError ? null : refusal(save.error);

  return (
    <Dialog open className={styles.dialog} onOpenChange={goBack}>
      <form noValidate className={styles.dialogForm} onSubmit={sendFirst}>
        <DialogHeader>
          <DialogTitle>{t(isChange ? 'resignation.changeTitle' : 'resignation.title')}</DialogTitle>
          <DialogDescription>
            {t('resignation.description', { code: employee.code, name: employee.fullName })}
          </DialogDescription>
        </DialogHeader>
        <div className={styles.dialogBody}>
          <Field>
            <FieldLabel htmlFor="resignation-date">{label}</FieldLabel>
            <Controller
              control={form.control}
              name="date"
              render={({ field }) => (
                <DateInput
                  aria-invalid={dateError ? true : undefined}
                  id="resignation-date"
                  onValueChange={(value) => field.onChange(value ?? '')}
                  pickerLabel={t('pickDate')}
                  value={field.value || null}
                />
              )}
            />
            <FieldError>{dateError}</FieldError>
          </Field>
          {warned.warning ? <ResignationWarning warning={warned.warning} /> : null}
          {refusalText ? <Callout title={refusalText} tone="destructive" /> : null}
        </div>
        <DialogFooter className={styles.dialogFooter}>
          <Button onClick={goBack} type="button" variant="outline">
            {t(backLabel)}
          </Button>
          {warned.warning ? (
            <Button disabled={save.isPending} onClick={sendAccepted} type="button">
              {t(isReminded ? 'action.recordAnyway' : 'action.saveAnyway')}
            </Button>
          ) : (
            <Button disabled={save.isPending} type="submit">
              {save.isPending ? t('action.saving') : t('action.save')}
            </Button>
          )}
        </DialogFooter>
      </form>
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};
