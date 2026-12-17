import {
  ACCOUNT_CODE_MAX_LENGTH,
  ACCOUNT_NAME_MAX_LENGTH,
  EAccountScope,
  EAccountType,
  EBalanceNature,
  EManualControlLevel,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, Field, FieldError, FieldLabel, Input, Select, SelectOption } from '@mindra-ui';

import { AccountSwitchFields } from './account-switch-fields';
import styles from './account.module.css';

import type { IAccountView } from '@finny/shared';

import type { TAccountFormApi } from '../use-account-form';

interface IAccountFormFieldsProps<TOutput> {
  form: TAccountFormApi<TOutput>;
  /** The parent: its tracking dimensions stay on and locked (QT-08). */
  parent: IAccountView | undefined;
  companyName: string;
  /** "Sửa": the code, scope, type and balance are not changed here. */
  isEdit: boolean;
  /** Without "Đổi chính sách" the control level is read only (3c). */
  canChangePolicy: boolean;
}

/** The fields of Bảng 4.2 in its order. A sentence under a field is a key of `account`. */
export const AccountFormFields = <TOutput,>({
  form,
  parent,
  companyName,
  isEdit,
  canChangePolicy,
}: IAccountFormFieldsProps<TOutput>) => {
  const { t } = useTranslation('account');
  const { errors } = form.formState;
  const scope = form.watch('scope');
  const balance = form.getValues('balanceNature');
  const errorOf = (message: string | undefined) => (message ? t(message) : null);
  const isLockKept = isEdit && form.formState.defaultValues?.postingLocked === true;
  // Bảng 4.2 row 7: computed from the parent, one below it.
  const level = String((parent?.level ?? 0) + 1);

  return (
    <div className={styles.formFields}>
      <Field>
        <FieldLabel className={styles.required} htmlFor="account-scope">
          {t('field.scope')}
        </FieldLabel>
        {isEdit ? (
          <Input
            readOnly
            className={styles.readOnly}
            id="account-scope"
            value={t(`scope.${scope}`)}
          />
        ) : (
          <Select id="account-scope" {...form.register('scope')}>
            {Object.values(EAccountScope).map((value) => (
              <SelectOption key={value} value={value}>
                {t(`scope.${value}`)}
              </SelectOption>
            ))}
          </Select>
        )}
      </Field>
      {scope === EAccountScope.Company ? (
        <Field>
          <FieldLabel htmlFor="account-company">{t('field.company')}</FieldLabel>
          <Input readOnly className={styles.readOnly} id="account-company" value={companyName} />
        </Field>
      ) : null}
      <Field>
        <FieldLabel htmlFor="account-parent">{t('field.parent')}</FieldLabel>
        <Input
          readOnly
          className={styles.readOnly}
          id="account-parent"
          value={parent ? `${parent.code} · ${parent.name}` : ''}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="account-level">{t('field.level')}</FieldLabel>
        <Input readOnly className={styles.readOnly} id="account-level" value={level} />
      </Field>
      <Field data-invalid={Boolean(errors.code)}>
        <FieldLabel className={styles.required} htmlFor="account-code">
          {t('field.code')}
        </FieldLabel>
        <Input
          aria-invalid={Boolean(errors.code)}
          autoComplete="off"
          className={cn(isEdit && styles.readOnly)}
          id="account-code"
          inputMode="numeric"
          maxLength={ACCOUNT_CODE_MAX_LENGTH + 1}
          readOnly={isEdit}
          {...form.register('code')}
        />
        <FieldError>{errorOf(errors.code?.message)}</FieldError>
      </Field>
      <Field className={styles.wide} data-invalid={Boolean(errors.name)}>
        <FieldLabel className={styles.required} htmlFor="account-name">
          {t('field.name')}
        </FieldLabel>
        <Input
          aria-invalid={Boolean(errors.name)}
          autoComplete="off"
          id="account-name"
          maxLength={ACCOUNT_NAME_MAX_LENGTH + 1}
          {...form.register('name')}
        />
        <FieldError>{errorOf(errors.name?.message)}</FieldError>
      </Field>
      <Field className={styles.wide} data-invalid={Boolean(errors.nameEn)}>
        <FieldLabel htmlFor="account-name-en">{t('field.nameEn')}</FieldLabel>
        <Input autoComplete="off" id="account-name-en" {...form.register('nameEn')} />
        <FieldError>{errorOf(errors.nameEn?.message)}</FieldError>
      </Field>
      <Field>
        <FieldLabel className={styles.required} htmlFor="account-type">
          {t('field.type')}
        </FieldLabel>
        {isEdit ? (
          <Input
            readOnly
            className={styles.readOnly}
            id="account-type"
            value={t(`type.${form.getValues('type')}`)}
          />
        ) : (
          <Select id="account-type" {...form.register('type')}>
            {Object.values(EAccountType).map((value) => (
              <SelectOption key={value} value={value}>
                {t(`type.${value}`)}
              </SelectOption>
            ))}
          </Select>
        )}
      </Field>
      <Field data-invalid={Boolean(errors.balanceNature)}>
        <FieldLabel className={styles.required} htmlFor="account-balance">
          {t('field.balanceNature')}
        </FieldLabel>
        {isEdit ? (
          <Input
            readOnly
            className={styles.readOnly}
            id="account-balance"
            value={balance === '' ? '' : t(`balance.${balance}`)}
          />
        ) : (
          <Select id="account-balance" {...form.register('balanceNature')}>
            <SelectOption value="" />
            {Object.values(EBalanceNature).map((value) => (
              <SelectOption key={value} value={value}>
                {t(`balance.${value}`)}
              </SelectOption>
            ))}
          </Select>
        )}
        <FieldError>{errorOf(errors.balanceNature?.message)}</FieldError>
      </Field>
      <AccountSwitchFields form={form} isLockKept={isLockKept} parent={parent} />
      <Field className={styles.wide}>
        <FieldLabel htmlFor="account-control">{t('field.manualControlLevel')}</FieldLabel>
        {canChangePolicy ? (
          <Select id="account-control" {...form.register('manualControlLevel')}>
            {Object.values(EManualControlLevel).map((value) => (
              <SelectOption key={value} value={value}>
                {t(`control.${value}`)}
              </SelectOption>
            ))}
          </Select>
        ) : (
          <Input
            readOnly
            className={styles.readOnly}
            id="account-control"
            value={t(`control.${form.getValues('manualControlLevel')}`)}
          />
        )}
        {canChangePolicy ? null : (
          <p className={cn(styles.muted, 'mindra-text-xs-regular')}>
            {t('field.manualControlReadOnly')}
          </p>
        )}
      </Field>
    </div>
  );
};
