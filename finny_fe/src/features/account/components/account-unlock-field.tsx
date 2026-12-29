import { useTranslation } from 'react-i18next';

import { useRegulationOptionsQuery } from '@/features/accounting-policy';
import { ChoiceReadNotice } from '@/features/approval';
import { useKeptRead } from '@/lib';
import { Field, FieldError, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { useAccountErrorText } from '../use-account-error-text';
import styles from './account.module.css';

import type { TAccountFormApi } from '../use-account-form';

/**
 * Luồng sửa 3, 3a (QT-11 c): lifting "Khóa ghi sổ" asks for the regulation it rests on. The
 * picker lists the regulations of the working company; the backend refuses one of another
 * company than the account's, Hoàn Long for a shared account (QT-63 f).
 */
export const AccountUnlockField = <TOutput,>({ form }: { form: TAccountFormApi<TOutput> }) => {
  const { t } = useTranslation('account');
  const errorText = useAccountErrorText();
  const options = useKeptRead(useRegulationOptionsQuery(), { isKeptWhenRefused: true });
  const error = form.formState.errors.unlockRegulationId?.message;

  return (
    <Field className={styles.wide} data-invalid={error !== undefined}>
      <FieldLabel htmlFor="account-unlock-regulation">{t('field.unlockRegulation')}</FieldLabel>
      <Select
        aria-invalid={error !== undefined}
        id="account-unlock-regulation"
        {...form.register('unlockRegulationId')}
      >
        <SelectOption value="">{t('field.unlockRegulationPlaceholder')}</SelectOption>
        {(options.data ?? []).map((regulation) => (
          <SelectOption key={regulation.id} value={regulation.id}>
            {regulation.documentNo}
          </SelectOption>
        ))}
      </Select>
      <FieldError>{error ? t(error) : null}</FieldError>
      <ChoiceReadNotice describeError={errorText} reads={[options]} />
    </Field>
  );
};
