import {
  ECostElement,
  EExpenseNature,
  EXPENSE_ITEM_NAME_MAX_LENGTH,
  needsCostElement,
} from '@finny/shared';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  cn,
  Field,
  FieldError,
  FieldLabel,
  Input,
  LimitedInput,
  Select,
  SelectOption,
} from '@mindra-ui';

import { REFUSED_FIELD_ERROR } from '../expense-item-form-refusal';
import { getSuggestedCostAccount } from '../expense-item-view';
import { ExpenseItemCodeField } from './expense-item-code-field';
import { ExpenseItemTaxFields } from './expense-item-tax-fields';
import styles from './expense-item.module.css';

import type { IExpenseItem, ISaveExpenseItemInput } from '@finny/shared';
import type { FieldError as IFormFieldError, UseFormReturn } from 'react-hook-form';

import type { IAccountChoice } from '../expense-item-view';
import type { IExpenseItemFormValues } from '../schemas';

interface IExpenseItemFormFieldsProps {
  form: UseFormReturn<IExpenseItemFormValues, unknown, ISaveExpenseItemInput>;
  /** The item edited, `null` for a new one. */
  item: IExpenseItem | null;
  parents: IExpenseItem[];
  accounts: IAccountChoice[];
}

/** Bảng 4.8a: the fields of an item, in the order of Figma 743:106470. */
export const ExpenseItemFormFields = ({
  form,
  item,
  parents,
  accounts,
}: IExpenseItemFormFieldsProps) => {
  const { t } = useTranslation('expenseItem');
  const { errors, isSubmitted } = form.formState;
  const [parentId, nature, suggestedAccountId] = useWatch({
    control: form.control,
    name: ['parentId', 'nature', 'suggestedAccountId'],
  });
  const errorOf = (error: IFormFieldError | undefined): string | undefined => {
    if (!error?.message) return undefined;
    return error.type === REFUSED_FIELD_ERROR ? error.message : t(error.message);
  };
  const nameError = errorOf(errors.name);
  const parentError = errorOf(errors.parentId);
  const costElementError = errorOf(errors.costElement);
  const accountError = errorOf(errors.suggestedAccountId);
  // The code of a used item or of one Finny loads stays as it is (QT-02, QT-38 d).
  const isCodeLocked = item !== null && (item.isSystem || item.isUsed);
  const costElementField = form.register('costElement');
  const natureField = form.register('nature');

  // The groups and accounts may load after the form opened. Their selects are controlled, so the
  // value the item has shows once its option arrives, not the first option of the list.
  // Bước 3: the cost element suggests 621, 622 or 627; the account stays changeable.
  const suggestFromElement = (value: string): void => {
    const element = Object.values(ECostElement).find((choice) => choice === value);
    const account = element
      ? accounts.find(({ code }) => code === getSuggestedCostAccount(element))
      : undefined;
    if (!account || account.id === form.getValues('suggestedAccountId')) return;
    // From the first "Lưu" on, checked again as a chosen one is: an old refusal goes.
    const options = { shouldDirty: true, shouldValidate: isSubmitted };
    form.setValue('suggestedAccountId', account.id, options);
  };

  // The nature decides whether the account fits (5e, 5g). What the backend refused of the account
  // itself stays until the account changes.
  const recheckAccount = (): void => {
    const accountErrorType = form.getFieldState('suggestedAccountId').error?.type;
    if (accountErrorType && accountErrorType !== REFUSED_FIELD_ERROR) {
      void form.trigger('suggestedAccountId');
    }
  };

  return (
    <div className={styles.formFields}>
      <ExpenseItemCodeField errorText={errorOf(errors.code)} form={form} isLocked={isCodeLocked} />
      <Field data-invalid={Boolean(nameError)}>
        <FieldLabel className={styles.required} htmlFor="expense-name">
          {t('field.name')}
        </FieldLabel>
        <LimitedInput
          aria-invalid={Boolean(nameError)}
          cutNote={t('error.nameCut')}
          id="expense-name"
          maxLength={EXPENSE_ITEM_NAME_MAX_LENGTH}
          {...form.register('name')}
        />
        <FieldError>{nameError}</FieldError>
      </Field>
      <Field data-invalid={Boolean(parentError)}>
        <FieldLabel htmlFor="expense-parent">{t('field.parent')}</FieldLabel>
        <Select
          aria-invalid={Boolean(parentError)}
          className={styles.select}
          id="expense-parent"
          {...form.register('parentId')}
          value={parentId}
        >
          <SelectOption value="">{t('field.parentNone')}</SelectOption>
          {parents.map((parent) => (
            <SelectOption key={parent.id} value={parent.id}>
              {t('format.choice', { code: parent.code, name: parent.name })}
            </SelectOption>
          ))}
        </Select>
        {parentError ? (
          <FieldError>{parentError}</FieldError>
        ) : (
          <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('field.parentHint')}</p>
        )}
      </Field>
      <Field>
        <FieldLabel className={styles.required} htmlFor="expense-level">
          {t('field.level')}
        </FieldLabel>
        <Input readOnly className={styles.readOnly} id="expense-level" value={parentId ? 2 : 1} />
        <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('field.levelHint')}</p>
      </Field>
      <Field>
        <FieldLabel className={styles.required} htmlFor="expense-nature">
          {t('field.nature')}
        </FieldLabel>
        <Select
          className={styles.select}
          id="expense-nature"
          {...natureField}
          onChange={(event) => {
            void natureField.onChange(event);
            recheckAccount();
          }}
        >
          {Object.values(EExpenseNature).map((value) => (
            <SelectOption key={value} value={value}>
              {t(`nature.${value}`)}
            </SelectOption>
          ))}
        </Select>
        <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('field.natureHint')}</p>
      </Field>
      {needsCostElement(nature, item) ? (
        <Field data-invalid={Boolean(costElementError)}>
          <FieldLabel className={styles.required} htmlFor="expense-cost-element">
            {t('field.costElement')}
          </FieldLabel>
          <Select
            aria-invalid={Boolean(costElementError)}
            className={styles.select}
            id="expense-cost-element"
            {...costElementField}
            onChange={(event) => {
              void costElementField.onChange(event);
              suggestFromElement(event.target.value);
            }}
          >
            <SelectOption value="">{t('field.choose')}</SelectOption>
            {Object.values(ECostElement).map((value) => (
              <SelectOption key={value} value={value}>
                {t(`costElement.${value}`)}
              </SelectOption>
            ))}
          </Select>
          <FieldError>{costElementError}</FieldError>
        </Field>
      ) : null}
      <Field data-invalid={Boolean(accountError)}>
        <FieldLabel htmlFor="expense-account">{t('field.account')}</FieldLabel>
        <Select
          aria-invalid={Boolean(accountError)}
          className={styles.select}
          id="expense-account"
          {...form.register('suggestedAccountId')}
          value={suggestedAccountId}
        >
          <SelectOption value="">{t('field.accountNone')}</SelectOption>
          {accounts.map((account) => (
            <SelectOption key={account.id} value={account.id}>
              {t('format.choice', { code: account.code, name: account.name })}
            </SelectOption>
          ))}
        </Select>
        <FieldError>{accountError}</FieldError>
      </Field>
      <ExpenseItemTaxFields form={form} />
    </div>
  );
};
