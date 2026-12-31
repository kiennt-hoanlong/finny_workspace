import { findControlSettingDefinition } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { getStandingRefusal, useFocusAfterSend, useFormLeave } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectOption,
  useToast,
} from '@mindra-ui';

import { useChangeCeoOptionMutation } from '../hooks';
import { composeControlSettingFormSchema } from '../schemas';
import { usePolicyErrorText } from '../use-policy-error-text';
import styles from './accounting-policy.module.css';

import type { IControlSetting } from '@finny/shared';

import type { TControlSettingFormValues } from '../schemas';

/** Stored values of a switch (Bảng 4.7e dòng 1). */
const SWITCH_ON = '1';
const SWITCH_OFF = '0';

interface ICeoOptionDialogProps {
  /** As it was when the dialog opened: its version is the one sent (2.3 dòng 6). */
  setting: IControlSetting;
  onDone: () => void;
  onCancel: () => void;
}

/**
 * "Sửa lựa chọn" of a CEO option (Figma 1475:292947; bước 2, 3). In force once saved; the
 * confirmation switch is chosen On or Off (issue #28 phần 8).
 */
export const CeoOptionDialog = ({ setting, onDone, onCancel }: ICeoOptionDialogProps) => {
  const { t } = useTranslation('accountingPolicy');
  const errorText = usePolicyErrorText();
  const { showToast } = useToast();
  const { isSwitch } = findControlSettingDefinition(setting.key);
  const form = useForm<TControlSettingFormValues>({
    resolver: zodResolver(composeControlSettingFormSchema(setting.key, false)),
    defaultValues: { value: String(setting.value), reason: '' },
  });
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose: onCancel });
  const change = useChangeCeoOptionMutation(() => {
    showToast(t('setting.toast.ceoSaved', { name: t(`setting.short.${setting.key}`) }));
    onDone();
  });
  const valueError = form.formState.errors.value
    ? t(`error.CONTROL_VALUE_OUT_OF_RANGE.${setting.key}`)
    : undefined;
  const saveError = getStandingRefusal(form.formState, change.error);
  const refusal = saveError ? errorText(saveError) : null;
  useFocusAfterSend(change.isPending);

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
        <form
          noValidate
          className={styles.dialogForm}
          onSubmit={form.handleSubmit(({ value }) =>
            change.mutate({
              key: setting.key,
              input: { value: Number(value), expectedUpdatedAt: setting.updatedAt },
            }),
          )}
        >
          <DialogHeader>
            <DialogTitle>
              {t('setting.form.ceoTitle', { name: t(`setting.name.${setting.key}`) })}
            </DialogTitle>
            <DialogDescription>{t('setting.form.ceoDescription')}</DialogDescription>
          </DialogHeader>
          <Field data-invalid={valueError !== undefined}>
            <FieldLabel htmlFor="ceo-option-value">{t('setting.form.value')}</FieldLabel>
            {isSwitch ? (
              <Select id="ceo-option-value" {...form.register('value')}>
                <SelectOption value={SWITCH_ON}>{t('setting.value.on')}</SelectOption>
                <SelectOption value={SWITCH_OFF}>{t('setting.value.off')}</SelectOption>
              </Select>
            ) : (
              <Input id="ceo-option-value" inputMode="numeric" {...form.register('value')} />
            )}
            <FieldError>{valueError}</FieldError>
          </Field>
          {refusal ? <Callout title={refusal} tone="destructive" /> : null}
          <DialogFooter>
            <Button onClick={leaving.requestClose} type="button" variant="outline">
              {t('action.cancel')}
            </Button>
            <Button disabled={change.isPending} type="submit">
              {t('action.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
