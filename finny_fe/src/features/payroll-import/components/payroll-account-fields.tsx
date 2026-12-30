import { PAYROLL_IMPORT_ACCOUNTS } from '@finny/shared';
import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { AccountPicker, POSTING_ACCOUNT_FILTER, showOnScreen } from '@/features/journal';
import { Field, FieldError, FieldLabel } from '@mindra-ui';

import styles from './payroll-account-fields.module.css';

import type { EPayrollImportAccount } from '@finny/shared';
import type { Control } from 'react-hook-form';

import type { TImportPayrollInput, TImportPayrollValues } from '../form-schemas';

interface IPayrollAccountFieldsProps {
  control: Control<TImportPayrollValues, unknown, TImportPayrollInput>;
  /** Id of the dialog, which the ids of the boxes start with. */
  id: string;
  isDisabled: boolean;
  /** What is wrong with a box; `undefined` while nothing is. */
  textOf: (box: EPayrollImportAccount) => string | undefined;
  /** A box is about to change: what was refused is no longer what the dialog holds. */
  onChange: () => void;
}

/**
 * "Tám ô tài khoản" of the dialog (UC 4.16 bước 2), which the design leaves out: the accounts the
 * salary entries of this one import are on, two in a row. Each takes any account of the company
 * that takes entries.
 */
export const PayrollAccountFields = ({
  control,
  id,
  isDisabled,
  textOf,
  onChange,
}: IPayrollAccountFieldsProps) => {
  const { t } = useTranslation('payrollImport');

  return (
    <fieldset className={styles.accounts}>
      <legend className={styles.legend}>{t('dialog.account.group')}</legend>
      {PAYROLL_IMPORT_ACCOUNTS.map((box) => {
        const boxId = `${id}-${box}`;
        const text = textOf(box);
        const errorId = text ? `${boxId}-error` : undefined;
        return (
          <Field key={box}>
            <FieldLabel className={styles.required} htmlFor={boxId}>
              {t(`dialog.account.label.${box}`)}
            </FieldLabel>
            <Controller
              control={control}
              name={`accounts.${box}`}
              render={({ field }) => (
                <AccountPicker
                  ref={field.ref}
                  aria-required
                  isClearable
                  aria-describedby={errorId}
                  aria-invalid={Boolean(text)}
                  disabled={isDisabled}
                  filter={POSTING_ACCOUNT_FILTER}
                  id={boxId}
                  onBlur={field.onBlur}
                  value={field.value}
                  onValueChange={(accountId) => {
                    onChange();
                    field.onChange(accountId);
                  }}
                />
              )}
            />
            <FieldError ref={showOnScreen} id={errorId}>
              {text}
            </FieldError>
          </Field>
        );
      })}
    </fieldset>
  );
};
