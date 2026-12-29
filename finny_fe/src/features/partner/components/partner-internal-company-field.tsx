import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getErrorTextKey, useKeptRead } from '@/lib';
import { Field, FieldError, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { useInternalCompaniesQuery } from '../hooks';
import styles from './partner-form.module.css';

import type { ICodedRef } from '@finny/shared';

import type { TPartnerFormApi } from '../use-partner-form';

interface IPartnerInternalCompanyFieldProps {
  form: TPartnerFormApi;
  id: string;
  error?: string;
}

/**
 * The companies to pick from: the active ones, which the backend lists, and the one the partner
 * came with when it has stopped since, so that saving the form keeps it.
 */
const withSavedCompany = (companies: ICodedRef[], saved: ICodedRef | null): ICodedRef[] =>
  saved && !companies.some(({ id }) => id === saved.id) ? [...companies, saved] : companies;

/**
 * "Pháp nhân tương ứng" (table 4.2, field 10): the company of the group the partner stands for,
 * shown and required while "Đối tác là pháp nhân khác trong nhóm" is ticked (QT-06). Several
 * partners may stand for one company. Design 4.2 draws no picker: built from the spec.
 */
export const PartnerInternalCompanyField = ({
  form,
  id,
  error,
}: IPartnerInternalCompanyFieldProps) => {
  const { t } = useTranslation(['partner', 'common']);
  // What was read stays to pick from: only a list never read has something to say here.
  const { data: companies, failure } = useKeptRead(useInternalCompaniesQuery(), {
    isKeptWhenRefused: true,
  });
  const savedCompany = useWatch({ control: form.control, name: 'savedInternalCompany' });
  const options = withSavedCompany(companies ?? [], savedCompany);
  const errorText = failure ? t(getErrorTextKey(failure.error), { ns: 'common' }) : error;

  return (
    <Field data-invalid={Boolean(errorText)}>
      <FieldLabel className={styles.required} htmlFor={id}>
        {t('field.internalCompanyId')}
      </FieldLabel>
      <Select
        aria-invalid={Boolean(errorText)}
        className={styles.select}
        id={id}
        {...form.register('internalCompanyId')}
      >
        <SelectOption value="">{t('form.internalCompanyPlaceholder')}</SelectOption>
        {options.map((company) => (
          <SelectOption key={company.id} value={company.id}>
            {company.name}
          </SelectOption>
        ))}
      </Select>
      <FieldError>{errorText}</FieldError>
    </Field>
  );
};
