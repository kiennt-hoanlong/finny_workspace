import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ApprovalSendDialog } from '@/features/approval';
import { hasErrorCode } from '@/lib';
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
  useToast,
} from '@mindra-ui';

import { changeControlParameter } from '../api';
import { formatSettingValue } from '../format';
import { useChangeParameterMutation, useRefreshAccountingPolicy } from '../hooks';
import { findPolicyErrorText } from '../policy-error-text';
import { composeControlSettingFormSchema } from '../schemas';
import styles from './accounting-policy.module.css';

import type { IControlSetting } from '@finny/shared';

import type { TControlSettingFormValues } from '../schemas';

interface IParameterDialogProps {
  company: string;
  /** As it was when the dialog opened: its version is the one sent (2.3 dòng 6). */
  setting: IControlSetting;
  /** "Tổng giám đốc xác nhận khi đổi ngưỡng" is on: the value goes through the send dialog. */
  requiresCeoConfirmation: boolean;
  onDone: () => void;
  onCancel: () => void;
}

/** Tham số 3a: a reason too long has its own sentence; empty, blank or refused is the missing one. */
const findReasonErrorKey = (formError: string | undefined, sendError: unknown) => {
  if (formError === 'validation.tooLong') return 'error.tooLong';
  if (formError !== undefined || hasErrorCode(sendError, EApiErrorCode.ControlReasonRequired)) {
    return 'error.CONTROL_REASON_REQUIRED';
  }
  return undefined;
};

/**
 * "Sửa tham số" (Figma 1475:292451; Tham số bước 2, 3). Off: the form has its own reason and the
 * value applies once saved. On: no reason here; "Lưu" opens "Gửi Tổng giám đốc xác nhận".
 */
export const ParameterDialog = ({
  company,
  setting,
  requiresCeoConfirmation,
  onDone,
  onCancel,
}: IParameterDialogProps) => {
  const { t } = useTranslation('accountingPolicy');
  const { t: tCommon } = useTranslation('common');
  const { showToast } = useToast();
  const { key, updatedAt: expectedUpdatedAt } = setting;
  const [sending, setSending] = useState<number | null>(null);
  const refresh = useRefreshAccountingPolicy();
  const form = useForm<TControlSettingFormValues>({
    resolver: zodResolver(composeControlSettingFormSchema(setting.key, !requiresCeoConfirmation)),
    defaultValues: { value: String(setting.value), reason: '' },
  });
  const name = t(`setting.short.${setting.key}`);
  const change = useChangeParameterMutation(() => {
    showToast(t('setting.toast.changed', { name, value: form.getValues('value') }));
    onDone();
  });
  const rangeText = t(`error.CONTROL_VALUE_OUT_OF_RANGE.${setting.key}`);
  const valueError =
    form.formState.errors.value || hasErrorCode(change.error, EApiErrorCode.ControlValueOutOfRange)
      ? rangeText
      : undefined;
  const reasonErrorKey = findReasonErrorKey(form.formState.errors.reason?.message, change.error);
  const reasonError = reasonErrorKey && t(reasonErrorKey, { field: t('setting.form.reason') });
  const isOwnError = valueError !== undefined || reasonError !== undefined;
  const refusal =
    change.error && !isOwnError ? findPolicyErrorText(change.error, t, tCommon) : null;
  const handleSave = (values: TControlSettingFormValues): void => {
    const value = Number(values.value);
    if (requiresCeoConfirmation) setSending(value);
    else change.mutate({ key, input: { value, reason: values.reason, expectedUpdatedAt } });
  };

  if (sending !== null) {
    return (
      <ApprovalSendDialog
        describeError={(error) => findPolicyErrorText(error, t, tCommon)}
        note={t('setting.sendNote')}
        onCancel={() => setSending(null)}
        onSent={() => {
          // The row shows the value waiting at once (Tham số bước 1, 3b).
          void refresh();
          showToast(t('setting.toast.sent', { name, value: sending }));
          onDone();
        }}
        send={(input) =>
          changeControlParameter({ key, input: { value: sending, expectedUpdatedAt, ...input } })
        }
        summary={t('setting.sendSummary', {
          name,
          company,
          before: formatSettingValue(setting.key, setting.value, t),
          after: formatSettingValue(setting.key, sending, t),
        })}
      />
    );
  }

  return (
    <Dialog open className={styles.dialog} onOpenChange={onCancel}>
      <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
        <DialogHeader>
          <DialogTitle>
            {t('setting.form.parameterTitle', { name: t(`setting.name.${setting.key}`) })}
          </DialogTitle>
          <DialogDescription>
            {t(
              requiresCeoConfirmation ? 'setting.form.parameterWaits' : 'setting.form.parameterNow',
              {
                value: formatSettingValue(setting.key, setting.value, t),
              },
            )}
          </DialogDescription>
        </DialogHeader>
        <Field data-invalid={valueError !== undefined}>
          <FieldLabel htmlFor="parameter-value">{t('setting.form.newValue')}</FieldLabel>
          <Input id="parameter-value" inputMode="numeric" {...form.register('value')} />
          <FieldError>{valueError}</FieldError>
        </Field>
        {requiresCeoConfirmation ? null : (
          <Field data-invalid={reasonError !== undefined}>
            <FieldLabel htmlFor="parameter-reason">{t('setting.form.reason')}</FieldLabel>
            <Input id="parameter-reason" {...form.register('reason')} />
            <FieldError>{reasonError}</FieldError>
          </Field>
        )}
        {refusal ? <Callout title={refusal} tone="destructive" /> : null}
        <DialogFooter>
          <Button onClick={onCancel} type="button" variant="outline">
            {t('action.cancel')}
          </Button>
          <Button disabled={change.isPending} type="submit">
            {t('action.save')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
};
