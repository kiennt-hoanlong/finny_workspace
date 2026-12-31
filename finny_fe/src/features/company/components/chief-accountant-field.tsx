import { useTranslation } from 'react-i18next';

import { getCompanyShortName } from '@/features/auth';
import { cn, SelectOption } from '@mindra-ui';

import { CompanySelectField } from './company-form-field';
import styles from './company.module.css';

import type { ICompanyDetail, IPersonOption } from '@finny/shared';
import type { UseFormRegisterReturn } from 'react-hook-form';

const NOTE_ID = 'company-chief-accountant-note';

interface IChiefAccountantFieldProps {
  company: ICompanyDetail;
  people: IPersonOption[];
  error: string | undefined;
  selectProps: UseFormRegisterReturn;
}

/**
 * "Kế toán trưởng" of "Sửa pháp nhân": whoever holds that role at the company (S1d). With nobody
 * to choose, the box is closed and says what to do first.
 */
export const ChiefAccountantField = ({
  company,
  people,
  error,
  selectProps,
}: IChiefAccountantFieldProps) => {
  const { t } = useTranslation('company');
  const isEmpty = people.length === 0;

  return (
    <div>
      <CompanySelectField
        error={error}
        id="company-chief-accountant"
        label={t('form.chiefAccountant')}
        selectProps={
          isEmpty ? { disabled: true, value: '', 'aria-describedby': NOTE_ID } : selectProps
        }
      >
        <SelectOption value="">{t('form.chiefAccountantPlaceholder')}</SelectOption>
        {people.map(({ id, name }) => (
          <SelectOption key={id} value={id}>
            {name}
          </SelectOption>
        ))}
      </CompanySelectField>
      {isEmpty ? (
        <p className={cn(styles.selectNote, 'mindra-text-xs-regular')} id={NOTE_ID}>
          {t('form.chiefAccountantNobody', { name: getCompanyShortName(company) })}
        </p>
      ) : null}
    </div>
  );
};
