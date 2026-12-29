import { useState } from 'react';

import { CURRENCY_CODE_LENGTH, CURRENCY_NAME_MAX_LENGTH, EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { getStandingRefusal, hasErrorCode, useFocusAfterSend, useFormLeave } from '@/lib';
import {
  Button,
  Callout,
  Checkbox,
  cn,
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Input,
  LimitedInput,
  Select,
  SelectOption,
} from '@mindra-ui';

import { CURRENCY_DECIMAL_CHOICES } from '../config';
import { useCreateCurrencyMutation, useUpdateCurrencyMutation } from '../hooks';
import { useCurrencyErrorText } from '../use-currency-error-text';
import { useCurrencyForm } from '../use-currency-form';
import styles from './currency.module.css';

import type { ICreateCurrencyInput, ICurrency } from '@finny/shared';

interface ICurrencyFormDialogProps {
  /** The currency to edit; `null` adds one. */
  currency: ICurrency | null;
  onClose: () => void;
  onSaved: (saved: ICurrency) => void;
}

/**
 * "Thêm loại tiền" and "Sửa loại tiền" (UC 4.13 bước 2, 3; issue #24 phần A2): the four fields of
 * Bảng 4.13a. On "Sửa" the code is read only (issue #25 câu 3), and so are the decimals of a
 * currency already used. A refusal of the backend (2a, 2b, issue #25) stays in the dialog.
 */
export const CurrencyFormDialog = ({ currency, onClose, onSaved }: ICurrencyFormDialogProps) => {
  const { t } = useTranslation('currency');
  const errorText = useCurrencyErrorText();
  const form = useCurrencyForm(currency);
  const create = useCreateCurrencyMutation(onSaved);
  const update = useUpdateCurrencyMutation(onSaved);
  const { errors, isDirty } = form.formState;
  const save = currency ? update : create;
  const isEdit = currency !== null;
  // MSG-CHUNG-24 is shown under the code, every other refusal at the foot of the form.
  const isCodeTaken = hasErrorCode(save.error, EApiErrorCode.CurrencyCodeTaken);
  // What the last "Lưu" sent, so a refusal under a field goes once that field changes.
  const [sentCode, setSentCode] = useState<string | null>(null);
  const isCodeAsSent = form.watch('code') === sentCode;
  const refusal = isCodeTaken ? null : getStandingRefusal(form.formState, save.error);
  const leaving = useFormLeave({ isDirty, onClose });
  useFocusAfterSend(save.isPending);
  const errorOf = (name: keyof typeof errors): string | undefined => {
    const message = errors[name]?.message;
    if (message) return t(message);
    return name === 'code' && isCodeTaken && isCodeAsSent ? errorText(save.error) : undefined;
  };

  const handleSave = ({ code, ...input }: ICreateCurrencyInput): void => {
    setSentCode(form.getValues('code'));
    if (!currency) {
      create.mutate({ code, ...input });
      return;
    }
    update.mutate({
      code: currency.code,
      input: { ...input, expectedUpdatedAt: currency.updatedAt },
    });
  };

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
        <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
          <DialogHeader>
            <DialogTitle>
              {currency ? t('dialog.editTitle', { code: currency.code }) : t('dialog.addTitle')}
            </DialogTitle>
          </DialogHeader>
          <div className={styles.formFields}>
            <Field data-invalid={Boolean(errorOf('code'))}>
              <FieldLabel className={styles.required} htmlFor="currency-code">
                {t('field.code')}
              </FieldLabel>
              <LimitedInput
                aria-invalid={Boolean(errorOf('code'))}
                className={cn(isEdit && styles.readOnly)}
                cutNote={t('error.codeCut')}
                id="currency-code"
                maxLength={CURRENCY_CODE_LENGTH}
                readOnly={isEdit}
                {...form.register('code')}
              />
              <FieldError>{errorOf('code')}</FieldError>
            </Field>
            <Field data-invalid={Boolean(errorOf('decimals'))}>
              <FieldLabel className={styles.required} htmlFor="currency-decimals">
                {t('field.decimals')}
              </FieldLabel>
              {currency?.isUsed ? (
                <Input
                  readOnly
                  className={styles.readOnly}
                  id="currency-decimals"
                  value={currency.decimals}
                />
              ) : (
                <Select id="currency-decimals" {...form.register('decimals')}>
                  {CURRENCY_DECIMAL_CHOICES.map((value) => (
                    <SelectOption key={value} value={value}>
                      {value}
                    </SelectOption>
                  ))}
                </Select>
              )}
              <FieldError>{errorOf('decimals')}</FieldError>
            </Field>
            <Field className={styles.wide} data-invalid={Boolean(errorOf('name'))}>
              <FieldLabel className={styles.required} htmlFor="currency-name">
                {t('field.name')}
              </FieldLabel>
              <LimitedInput
                aria-invalid={Boolean(errorOf('name'))}
                cutNote={t('error.nameCut')}
                id="currency-name"
                maxLength={CURRENCY_NAME_MAX_LENGTH}
                {...form.register('name')}
              />
              <FieldError>{errorOf('name')}</FieldError>
            </Field>
            <label className={cn(styles.wide, styles.checkboxField, 'mindra-text-sm-regular')}>
              <Checkbox {...form.register('isBase')} />
              {t('field.isBase')}
            </label>
          </div>
          {refusal ? <Callout title={errorText(refusal)} tone="destructive" /> : null}
          <DialogFooter>
            <Button onClick={leaving.requestClose} type="button" variant="outline">
              {t('action.cancel')}
            </Button>
            <Button disabled={save.isPending} type="submit">
              {t('action.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
