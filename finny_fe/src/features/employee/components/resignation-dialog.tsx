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
  formatIsoAsVnDate,
} from '@mindra-ui';

import { readFieldMessages } from '../format';
import { useSaveResignationMutation } from '../hooks';
import { resignationFormSchema } from '../schemas';
import styles from './employee.module.css';
import { useRefusalText } from './use-refusal-text';
import { useWarnedSave } from './use-warned-save';

import type { IEmployeeDetail } from '@finny/shared';

import type { TResignationFormValues } from '../schemas';

interface IResignationDialogProps {
  employee: IEmployeeDetail;
  /** "Sửa ngày nghỉ việc" rather than "Ghi nhận nghỉ việc". */
  isChange: boolean;
  onClose: () => void;
  /** The departments the person heads: the page reminds HR to choose new heads (step 2). */
  onSaved: (headOf: string[], date: string) => void;
}

/**
 * "Ghi nhận nghỉ việc" (Figma 739:102431) and "Sửa ngày nghỉ việc" in the same dialog. The questions
 * of N1c and step 3 show in the dialog, in the warning box Figma draws for the advance (N2), with
 * "Vẫn lưu" and "Sửa lại", which goes back to the date and leaves nothing.
 */
export const ResignationDialog = ({
  employee,
  isChange,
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
      { id: employee.id, isChange, input: { date, acknowledged } },
      {
        onSuccess: ({ headOf }) => {
          onSaved(headOf, date);
          onClose();
        },
        onError: (error) => {
          warned.take(error);
        },
      },
    );

  const submit = (acknowledge: () => EEmployeeWarning[]) =>
    form.handleSubmit(
      ({ date }) => send(date, acknowledge()),
      () => {
        // What was said of the date before is about another one.
        warned.reset();
        save.reset();
      },
    );
  const sendFirst = submit(() => {
    warned.reset();
    return [];
  });

  const warningText = (() => {
    if (!warned.warning) return null;
    const [first = '', second = '', third] = warned.warning.mentions;
    if (warned.warning.code === EEmployeeWarning.ResignationDateFar) {
      return t('warning.RESIGNATION_DATE_FAR', { date: formatIsoAsVnDate(first) });
    }
    const day = formatIsoAsVnDate(second);
    return third
      ? t('warning.RESIGNATION_TAKES_EFFECT', { code: first, day, name: third })
      : t('warning.RESIGNATION_TAKES_EFFECT_UNLINKED', { code: first, day });
  })();
  // The warning is a choice of its own: its way back, Esc included, is "Sửa lại" (dòng 19 f).
  const goBack = warned.warning ? warned.reset : leaving.requestClose;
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
          {warningText ? <Callout title={warningText} tone="warning" /> : null}
          {refusalText ? <Callout title={refusalText} tone="destructive" /> : null}
        </div>
        <DialogFooter className={styles.dialogFooter}>
          <Button onClick={goBack} type="button" variant="outline">
            {warned.warning ? t('action.fixAgain') : t('action.cancel')}
          </Button>
          {warned.warning ? (
            <Button disabled={save.isPending} onClick={submit(warned.accept)} type="button">
              {save.isPending ? t('action.saving') : t('action.saveAnyway')}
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
