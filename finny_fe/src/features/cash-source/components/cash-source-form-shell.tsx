import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { ChoiceReadNotice, LeaveFormQuestion } from '@/features/approval';
import { useCurrencyListQuery } from '@/features/currency';
import { useBanksQuery } from '@/features/partner';
import { getLostFile, isRefusedForItself } from '@/features/stored-file';
import {
  getFieldErrors,
  getStandingRefusal,
  useFocusAfterSend,
  useFormLeave,
  useKeptRead,
} from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { useCashSourceErrorText } from '../use-cash-source-error-text';
import { useCashSourceFieldErrors } from '../use-cash-source-form';
import { CashSourceBankFields } from './cash-source-bank-fields';
import { CashSourceFileField } from './cash-source-file-field';
import { CashSourceIdentityFields } from './cash-source-identity-fields';
import { CashSourceMoneyFields } from './cash-source-money-fields';
import styles from './cash-source.module.css';

import type { ICashSource, ICashSourceOptions } from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { ICashSourceFormRules } from '../cash-source-view';
import type { ICashSourceFormValues } from '../schemas';

interface ICashSourceFormShellProps {
  title: string;
  description?: string;
  form: UseFormReturn<ICashSourceFormValues>;
  rules: ICashSourceFormRules;
  source: ICashSource | null;
  options: ICashSourceOptions | null;
  isPending: boolean;
  /** The last refusal: under its field, or above the buttons. */
  error: unknown;
  onSave: (values: ICashSourceFormValues) => void;
  onClose: () => void;
}

/**
 * The dialog of "Thêm nguồn tiền" (Figma 743:122734) and of "Sửa" in its layout (issue #24 phần
 * 8): the fields of Bảng 4.16 in two columns, "Hủy" and "Lưu". "Hủy" or Esc with data typed asks
 * first (QT-93 i).
 */
export const CashSourceFormShell = ({
  title,
  description,
  form,
  rules,
  source,
  options,
  isPending,
  error,
  onSave,
  onClose,
}: ICashSourceFormShellProps) => {
  const { t } = useTranslation('cashSource');
  const errorText = useCashSourceErrorText();
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose });
  // What the last "Lưu" sent, as typed: the refusals under the fields are about it.
  const [sentValues, setSentValues] = useState<ICashSourceFormValues | null>(null);
  const errorOf = useCashSourceFieldErrors(form, error, sentValues, t);
  // Said at the file: one refused for itself, or whose upload got no answer.
  const isAboutFile = isRefusedForItself(error) || getLostFile(error) !== null;
  const refusal =
    !isAboutFile && getFieldErrors(error).length === 0
      ? getStandingRefusal(form.formState, error)
      : null;
  const lists = {
    banks: useKeptRead(useBanksQuery(), { isKeptWhenRefused: true }),
    currencies: useKeptRead(useCurrencyListQuery(), { isKeptWhenRefused: true }),
  };
  const fieldsProps = { form, rules, errorOf, source, options, lists };

  const handleSave = (values: ICashSourceFormValues): void => {
    setSentValues(form.getValues());
    onSave(values);
  };
  useFocusAfterSend(isPending);

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
        <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
          <div className={styles.formFields}>
            <CashSourceIdentityFields {...fieldsProps} />
            <CashSourceBankFields {...fieldsProps} />
            <CashSourceMoneyFields {...fieldsProps} />
            <CashSourceFileField error={error} form={form} rules={rules} />
          </div>
          <ChoiceReadNotice describeError={errorText} reads={Object.values(lists)} />
          {refusal ? <Callout title={errorText(refusal)} tone="destructive" /> : null}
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
