import { EMAIL_MAX_LENGTH, PHONE_MAX_LENGTH, USER_NAME_MAX_LENGTH } from '@finny/shared';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { formatCompanyLabel } from '@/features/auth';
import {
  Callout,
  cn,
  Field,
  FieldError,
  FieldLabel,
  Input,
  LimitedInput,
  Select,
  SelectOption,
} from '@mindra-ui';

import { EmailTakenError } from './email-taken-error';
import styles from './user.module.css';

import type { IWorkingCompany } from '@finny/shared';

import type { TUserFormApi } from '../use-user-form';

interface IUserFormFieldsProps {
  form: TUserFormApi;
  /** The email the last save was refused for, because it already has an account (3c). */
  takenEmail: string | null;
  /** The email only changes by a signed document (3e): the box is read-only and says so. */
  isEmailLocked?: boolean;
  /** What the default company is chosen from. A new account has none: it is chosen later. */
  companies?: IWorkingCompany[];
  /** The account being edited has no default company yet. */
  hasNoDefaultCompany?: boolean;
  /** Set while the email of someone else is being changed: whose sessions will end (QT-03b). */
  passwordFor?: string;
  /** At an inactive working company only the email may change (FIN-01 QT-16.3). */
  isEmailOnly?: boolean;
}

/**
 * The fields of FIN-01 Bảng 4.4, in the order of the add and edit dialogs (Figma 736:328448,
 * 736:329577). Changing the email of someone else adds the editor's own password to them.
 */
export const UserFormFields = ({
  form,
  takenEmail,
  isEmailLocked = false,
  companies,
  hasNoDefaultCompany = false,
  passwordFor,
  isEmailOnly = false,
}: IUserFormFieldsProps) => {
  const { t } = useTranslation('user');
  const { t: tCommon } = useTranslation('common');
  const { errors } = form.formState;
  const email = useWatch({ control: form.control, name: 'email' });
  const isEmailTaken = takenEmail !== null && email.trim() === takenEmail;
  const phoneLimit = { max: PHONE_MAX_LENGTH };

  return (
    <div className={styles.formFields}>
      <Field data-invalid={Boolean(errors.email) || isEmailTaken}>
        <FieldLabel className={styles.required} htmlFor="user-email">
          {t('form.email')}
        </FieldLabel>
        <LimitedInput
          aria-invalid={Boolean(errors.email) || isEmailTaken}
          aria-required="true"
          autoComplete="off"
          className={cn(isEmailLocked && styles.readOnly)}
          cutNote={tCommon('input.cut', { field: t('form.email'), max: EMAIL_MAX_LENGTH })}
          id="user-email"
          inputMode="email"
          maxLength={EMAIL_MAX_LENGTH}
          readOnly={isEmailLocked}
          {...form.register('email')}
        />
        {isEmailLocked ? (
          <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('form.error.emailLocked')}</p>
        ) : null}
        {errors.email?.message ? (
          <FieldError>{t(errors.email.message, { field: t('form.email') })}</FieldError>
        ) : null}
        {!errors.email && takenEmail !== null && isEmailTaken ? (
          <EmailTakenError email={takenEmail} />
        ) : null}
      </Field>
      <Field data-invalid={Boolean(errors.name)}>
        <FieldLabel className={styles.required} htmlFor="user-name">
          {t('form.name')}
        </FieldLabel>
        <LimitedInput
          aria-invalid={Boolean(errors.name)}
          aria-required="true"
          autoComplete="off"
          className={cn(isEmailOnly && styles.readOnly)}
          cutNote={tCommon('input.cut', { field: t('form.name'), max: USER_NAME_MAX_LENGTH })}
          id="user-name"
          maxLength={USER_NAME_MAX_LENGTH}
          placeholder={t('form.namePlaceholder')}
          readOnly={isEmailOnly}
          {...form.register('name')}
        />
        {errors.name?.message ? (
          <FieldError>
            {t(errors.name.message, { field: t('form.name'), max: USER_NAME_MAX_LENGTH })}
          </FieldError>
        ) : null}
      </Field>
      <Field data-invalid={Boolean(errors.phone)}>
        <FieldLabel htmlFor="user-phone">{t('form.phone')}</FieldLabel>
        <LimitedInput
          aria-describedby="user-phone-hint"
          aria-invalid={Boolean(errors.phone)}
          autoComplete="off"
          className={cn(isEmailOnly && styles.readOnly)}
          cutNote={tCommon('input.cut', { field: t('form.phone'), max: PHONE_MAX_LENGTH })}
          id="user-phone"
          inputMode="tel"
          maxLength={PHONE_MAX_LENGTH}
          readOnly={isEmailOnly}
          {...form.register('phone')}
        />
        {errors.phone?.message ? (
          <FieldError>{t(errors.phone.message, phoneLimit)}</FieldError>
        ) : (
          <p className={cn(styles.hint, 'mindra-text-xs-regular')} id="user-phone-hint">
            {t('form.phoneHint', phoneLimit)}
          </p>
        )}
      </Field>
      <Field>
        <FieldLabel htmlFor="user-default-company">{t('form.defaultCompany')}</FieldLabel>
        {companies ? (
          <Select
            className={styles.select}
            disabled={isEmailOnly}
            id="user-default-company"
            {...form.register('defaultCompanyId')}
          >
            {/* A select has no "nothing chosen": the blank line is there only until one is. */}
            {hasNoDefaultCompany ? <SelectOption value="" /> : null}
            {companies.map((company) => (
              <SelectOption key={company.id} value={company.id}>
                {formatCompanyLabel(company)}
              </SelectOption>
            ))}
          </Select>
        ) : (
          <>
            <Select disabled className={styles.select} id="user-default-company" value="">
              <SelectOption value="">{t('form.defaultCompanyLater')}</SelectOption>
            </Select>
            <p className={cn(styles.hint, 'mindra-text-xs-regular')}>
              {t('form.defaultCompanyLaterHint')}
            </p>
          </>
        )}
      </Field>
      {passwordFor === undefined ? null : (
        <>
          <Callout
            className={styles.wrapCallout}
            title={t('form.emailChangeTitle', { name: passwordFor })}
            tone="warning"
          >
            {t('form.emailChangeText')}
          </Callout>
          <Field data-invalid={Boolean(errors.password)}>
            <FieldLabel className={styles.required} htmlFor="user-password">
              {t('form.password')}
            </FieldLabel>
            <Input
              aria-describedby="user-password-hint"
              aria-invalid={Boolean(errors.password)}
              aria-required="true"
              autoComplete="current-password"
              id="user-password"
              type="password"
              {...form.register('password')}
            />
            <p className={cn(styles.hint, 'mindra-text-xs-regular')} id="user-password-hint">
              {t('form.confirmEmailChange')}
            </p>
            {errors.password?.message ? (
              <FieldError>{t(errors.password.message, { field: t('form.password') })}</FieldError>
            ) : null}
          </Field>
        </>
      )}
    </div>
  );
};
