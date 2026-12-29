import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useFormLeave } from '@/lib';
import {
  Button,
  Callout,
  Checkbox,
  cn,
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
  Input,
} from '@mindra-ui';

import { readWarning } from '../format';
import { useSaveRehireMutation } from '../hooks';
import { composeRehireFormSchema } from '../schemas';
import { ConfirmDialog } from './confirm-dialog';
import styles from './employee.module.css';
import { useRefusalText } from './use-refusal-text';
import { useRehireErrors } from './use-rehire-errors';
import { useWarnedSave } from './use-warned-save';

import type { EEmployeeWarning, IEmployeeDetail } from '@finny/shared';

import type { TRehireFormInput, TRehireFormValues } from '../schemas';

interface IRehireDialogProps {
  employee: IEmployeeDetail;
  /** "Sửa ngày làm việc lại". */
  isChange: boolean;
  /** Opened by "Sửa ngày nghỉ ghi nhầm": it is the title, and the box is ticked (kiểm 21). */
  isMistaken: boolean;
  onClose: () => void;
  /** The return date saved; `null` for a mistaken resignation. */
  onSaved: (date: string | null) => void;
}

/**
 * "Làm việc lại" (Figma 739:102650), "Sửa ngày làm việc lại" and "Sửa ngày nghỉ ghi nhầm" in one
 * dialog. A record whose numbers were erased asks for the citizen id again (QT-21b f). A day that is
 * today or past asks first, the record works again at once (step 2).
 */
export const RehireDialog = ({
  employee,
  isChange,
  isMistaken,
  onClose,
  onSaved,
}: IRehireDialogProps) => {
  const { t } = useTranslation('employee');
  const refusal = useRefusalText({ isForm: true });
  const warned = useWarnedSave();
  const save = useSaveRehireMutation();
  const form = useForm<TRehireFormValues, unknown, TRehireFormInput>({
    resolver: zodResolver(composeRehireFormSchema(employee.isErased)),
    defaultValues: {
      date: employee.rehireDate ?? '',
      isResignationMistaken: isMistaken,
      citizenId: '',
    },
  });
  const isMistakenNow = useWatch({ control: form.control, name: 'isResignationMistaken' });
  const { errors, isDirty } = form.formState;
  const leaving = useFormLeave({ isDirty, onClose });
  const { dateError, citizenError, hasFieldErrors } = useRehireErrors(errors, save.error);
  const refusalText = hasFieldErrors || readWarning(save.error) ? null : refusal(save.error);
  const openTitle = isMistaken ? 'rehire.mistakenTitle' : 'rehire.title';
  const resignedOn = formatIsoAsVnDate(employee.resignationDate ?? '');

  const submit = (acknowledge: () => EEmployeeWarning[]) =>
    form.handleSubmit(
      (input) => {
        const acknowledged = acknowledge();
        save.mutate(
          {
            id: employee.id,
            isChange,
            // The backend release before this one refuses the field, and asks nothing.
            input: acknowledged.length > 0 ? { ...input, acknowledged } : input,
          },
          {
            onSuccess: () => onSaved(input.isResignationMistaken ? null : input.date),
            onError: (error) => {
              warned.take(error);
            },
          },
        );
      },
      // What the backend said was about the values before.
      () => save.reset(),
    );
  const sendFirst = submit(() => {
    warned.reset();
    return [];
  });

  return (
    <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
      <form noValidate className={styles.dialogForm} onSubmit={sendFirst}>
        <DialogHeader>
          <DialogTitle>{t(isChange ? 'rehire.changeTitle' : openTitle)}</DialogTitle>
          <DialogDescription>
            {t('rehire.description', {
              code: employee.code,
              name: employee.fullName,
              date: resignedOn,
            })}
          </DialogDescription>
        </DialogHeader>
        <div className={styles.dialogBody}>
          {isChange ? null : (
            <label className={cn(styles.headerAside, 'mindra-text-sm-regular')}>
              <Controller
                control={form.control}
                name="isResignationMistaken"
                render={({ field }) => (
                  <Checkbox
                    checked={field.value}
                    onChange={(event) => field.onChange(event.target.checked)}
                  />
                )}
              />
              {t('rehire.mistaken')}
            </label>
          )}
          {isMistakenNow ? (
            <p className={cn(styles.note, 'mindra-text-xs-regular')}>{t('rehire.mistakenHint')}</p>
          ) : (
            <Field>
              <FieldLabel htmlFor="rehire-date">{t('rehire.date')}</FieldLabel>
              <Controller
                control={form.control}
                name="date"
                render={({ field }) => (
                  <DateInput
                    aria-invalid={dateError ? true : undefined}
                    id="rehire-date"
                    onValueChange={(value) => field.onChange(value ?? '')}
                    pickerLabel={t('pickDate')}
                    value={field.value || null}
                  />
                )}
              />
              {dateError ? (
                <FieldError>{dateError}</FieldError>
              ) : (
                <p className={cn(styles.note, 'mindra-text-xs-regular')}>
                  {t('rehire.dateHint', { date: resignedOn })}
                </p>
              )}
            </Field>
          )}
          {employee.isErased ? (
            <Field>
              <FieldLabel htmlFor="rehire-citizen-id">{t('rehire.citizenId')}</FieldLabel>
              <Input
                aria-invalid={citizenError ? true : undefined}
                id="rehire-citizen-id"
                {...form.register('citizenId')}
              />
              {citizenError ? <FieldError>{citizenError}</FieldError> : null}
            </Field>
          ) : null}
          {employee.user ? (
            <p className={cn(styles.note, 'mindra-text-xs-regular')}>
              {t('rehire.lockedAccount', { email: employee.user.email })}
            </p>
          ) : null}
          {refusalText ? <Callout title={refusalText} tone="destructive" /> : null}
        </div>
        <DialogFooter className={styles.dialogFooter}>
          <Button onClick={leaving.requestClose} type="button" variant="outline">
            {t('action.cancel')}
          </Button>
          <Button disabled={save.isPending} type="submit">
            {save.isPending ? t('action.saving') : t('action.save')}
          </Button>
        </DialogFooter>
      </form>
      <ConfirmDialog
        confirmLabel={t('action.rehire')}
        error={null}
        isOpen={warned.warning !== null}
        isPending={save.isPending}
        message={t('warning.REHIRE_TAKES_EFFECT', { code: employee.code })}
        onClose={warned.reset}
        onConfirm={submit(warned.accept)}
        title={t('action.rehire')}
      />
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};
