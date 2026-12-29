import { EApiErrorCode } from '@finny/shared';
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

import { readFieldMessages } from '../format';
import { useSaveRehireMutation } from '../hooks';
import { composeRehireFormSchema } from '../schemas';
import styles from './employee.module.css';
import { useRefusalText } from './use-refusal-text';

import type { IEmployeeDetail } from '@finny/shared';

import type { TRehireFormInput, TRehireFormValues } from '../schemas';

interface IRehireDialogProps {
  employee: IEmployeeDetail;
  /** "Sửa ngày làm việc lại". */
  isChange: boolean;
  /** Opened by "Sửa ngày nghỉ ghi nhầm": the box is ticked (kiểm 21). */
  isMistaken: boolean;
  onClose: () => void;
  /** The return date saved; `null` for a mistaken resignation. */
  onSaved: (date: string | null) => void;
}

/**
 * "Làm việc lại" (Figma 739:102650), "Sửa ngày làm việc lại" and "Sửa ngày nghỉ ghi nhầm" in one
 * dialog. A record whose numbers were erased asks for the citizen id again (QT-21b f).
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
  const messages = readFieldMessages(save.error);
  const messageOf = (field: string, label: string): string | null => {
    const found = messages.find((message) => message.field === field);
    return found
      ? t(found.key, { label, mention: found.mentions.map(formatIsoAsVnDate).join(', ') })
      : null;
  };
  // MSG-CHUNG-16, told by the form; any other sentence is the backend's.
  const dateError = errors.date?.message
    ? t(errors.date.message, { field: t('rehire.date') })
    : messageOf('date', t('rehire.date'));
  // L1c: an erased number is asked for with its own sentence.
  const ownCitizenError = errors.citizenId?.message;
  const isCitizenIdMissing =
    ownCitizenError === `error.${EApiErrorCode.FieldRequired}` ||
    messages.some(
      ({ field, key }) => field === 'citizenId' && key === `error.${EApiErrorCode.FieldRequired}`,
    );
  const composeCitizenError = (): string | null => {
    if (isCitizenIdMissing) return t('rehire.citizenIdErased');
    const label = t('rehire.citizenId');
    return ownCitizenError ? t(ownCitizenError, { label }) : messageOf('citizenId', label);
  };
  const citizenError = composeCitizenError();
  const resignedOn = formatIsoAsVnDate(employee.resignationDate ?? '');

  return (
    <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
      <form
        noValidate
        className={styles.dialogForm}
        onSubmit={form.handleSubmit(
          (input) =>
            save.mutate(
              { id: employee.id, isChange, input },
              { onSuccess: () => onSaved(input.isResignationMistaken ? null : input.date) },
            ),
          // What the backend said was about the values before.
          () => save.reset(),
        )}
      >
        <DialogHeader>
          <DialogTitle>{t(isChange ? 'rehire.changeTitle' : 'rehire.title')}</DialogTitle>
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
          {messages.length === 0 && save.error ? (
            <Callout title={refusal(save.error) ?? ''} tone="destructive" />
          ) : null}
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
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};
