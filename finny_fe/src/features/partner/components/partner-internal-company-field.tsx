import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ReadFailure } from '@/features/approval';
import { useReadFailureText } from '@/features/list-filter';
import { Field, FieldError, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { useInternalCompaniesQuery } from '../use-partner-form-requests';
import styles from './partner-form.module.css';

import type { ICodedRef } from '@finny/shared';

import type { IPartnerFieldState } from '../partner-form-errors';
import type { TPartnerFormApi } from '../use-partner-form';

interface IPartnerInternalCompanyFieldProps extends IPartnerFieldState {
  form: TPartnerFormApi;
  id: string;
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
 * partners may stand for one company. Design 4.2 draws no picker: built from the spec. Companies
 * that could not be read say so in the form, with "Tải lại": what was typed stays.
 */
export const PartnerInternalCompanyField = ({
  form,
  id,
  isInvalid,
  error,
}: IPartnerInternalCompanyFieldProps) => {
  const { t } = useTranslation('partner');
  const getFailureText = useReadFailureText();
  const companies = useInternalCompaniesQuery();
  const savedCompany = useWatch({ control: form.control, name: 'savedInternalCompany' });
  const options = withSavedCompany(companies.data ?? [], savedCompany);

  const handleRetry = (): void => {
    void companies.refetch();
  };

  return (
    <Field data-invalid={isInvalid}>
      <FieldLabel className={styles.required} htmlFor={id}>
        {t('field.internalCompanyId')}
      </FieldLabel>
      <Select
        aria-invalid={isInvalid}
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
      <FieldError>{error}</FieldError>
      {companies.isLoadingError ? (
        <ReadFailure describeError={getFailureText} error={companies.error} onRetry={handleRetry} />
      ) : null}
    </Field>
  );
};
