import { EApiErrorCode, PHONE_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { formatCompanyLabel } from '@/features/auth';
import { hasErrorCode, useUnsavedChanges } from '@/lib';
import {
  Button,
  Callout,
  cn,
  Field,
  FieldError,
  FieldLabel,
  LimitedInput,
  Select,
  SelectOption,
} from '@mindra-ui';

import {
  formatProfileTime,
  getProfileSaveErrorTextKey,
  toProfileFormValues,
  toUpdateProfileInput,
} from '../format';
import { useUpdateMyProfileMutation } from '../hooks';
import { profileFormSchema } from '../schemas';
import { ProfileCard } from './profile-card';
import { ProfileReadOnlyField } from './profile-read-only-field';
import styles from './profile.module.css';

import type { IMyProfile } from '@finny/shared';

import type { TProfileFormInput } from '../schemas';

/**
 * The account block of "Hồ sơ của tôi" (FIN-01 UC 4.2, steps 1 to 3; Figma 673:109233): email,
 * name and the previous login are read-only, the phone and the default company are saved.
 */
export const ProfileAccountForm = ({ profile }: { profile: IMyProfile }) => {
  const { t } = useTranslation(['profile', 'common']);
  const { t: tCommon } = useTranslation('common');
  const { mutate, isPending, isSuccess, error } = useUpdateMyProfileMutation();
  const {
    register,
    handleSubmit,
    reset,
    resetField,
    formState: { errors, isDirty },
  } = useForm<TProfileFormInput>({
    resolver: zodResolver(profileFormSchema),
    // What the user is typing survives a profile read again in the background.
    values: toProfileFormValues(profile),
    resetOptions: { keepDirtyValues: true },
  });
  useUnsavedChanges(isDirty);
  const phoneLimit = { max: PHONE_MAX_LENGTH };
  const previousLogin = profile.previousLoginAt
    ? formatProfileTime(profile.previousLoginAt)
    : t('account.noPreviousLogin');

  const handleSave = (values: TProfileFormInput): void =>
    mutate(toUpdateProfileInput(values), {
      onSuccess: (saved) => reset(toProfileFormValues(saved)),
      // A refused choice is dropped, so that the profile read again shows what it is now.
      onError: (failure) => {
        if (hasErrorCode(failure, EApiErrorCode.DefaultCompanyNotAllowed)) {
          resetField('defaultCompanyId');
        }
      },
    });

  return (
    <ProfileCard title={t('account.title')}>
      <form noValidate className={styles.cardBody} onSubmit={handleSubmit(handleSave)}>
        {isSuccess && !errors.phone ? <Callout title={t('account.saved')} tone="success" /> : null}
        {error ? (
          <Callout title={t(getProfileSaveErrorTextKey(error), phoneLimit)} tone="destructive" />
        ) : null}
        <div className={styles.fields}>
          <ProfileReadOnlyField
            id="profile-email"
            label={t('account.email')}
            value={profile.email}
          />
          <ProfileReadOnlyField id="profile-name" label={t('account.name')} value={profile.name} />
          <Field data-invalid={Boolean(errors.phone)}>
            <FieldLabel htmlFor="profile-phone">{t('account.phone')}</FieldLabel>
            <LimitedInput
              aria-invalid={Boolean(errors.phone)}
              autoComplete="tel"
              cutNote={tCommon('input.cut', { field: t('account.phone'), max: PHONE_MAX_LENGTH })}
              id="profile-phone"
              inputMode="tel"
              maxLength={PHONE_MAX_LENGTH}
              {...register('phone')}
            />
            {errors.phone?.message ? (
              <FieldError>{t(errors.phone.message, phoneLimit)}</FieldError>
            ) : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="profile-default-company">{t('account.defaultCompany')}</FieldLabel>
            <Select
              className={cn(styles.select, styles.optionalSelect)}
              id="profile-default-company"
              {...register('defaultCompanyId')}
            >
              <SelectOption value="">{t('account.defaultCompanyPlaceholder')}</SelectOption>
              {profile.selectableCompanies.map((company) => (
                <SelectOption key={company.id} value={company.id}>
                  {formatCompanyLabel(company)}
                </SelectOption>
              ))}
            </Select>
          </Field>
          <ProfileReadOnlyField
            id="profile-previous-login"
            label={t('account.previousLogin')}
            value={previousLogin}
          />
        </div>
        <div className={styles.actions}>
          <Button disabled={isPending} type="submit">
            {isPending ? t('account.saving') : t('account.save')}
          </Button>
        </div>
      </form>
    </ProfileCard>
  );
};
