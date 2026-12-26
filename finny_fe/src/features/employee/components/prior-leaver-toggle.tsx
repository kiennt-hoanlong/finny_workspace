import { FINNY_ADOPTION_DATE } from '@finny/shared';
import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Checkbox, cn, formatIsoAsVnDate } from '@mindra-ui';

import styles from './employee.module.css';

import type { UseFormReturn } from 'react-hook-form';

import type { TEmployeeFormInput, TEmployeeFormValues } from '../schemas';

interface IPriorLeaverToggleProps {
  form: UseFormReturn<TEmployeeFormValues, unknown, TEmployeeFormInput>;
  isDisabled: boolean;
  onChanged: () => void;
}

/**
 * "Đã nghỉ trước 01/01/2027" (QT-43.8): the record of someone who left before the group used Finny.
 * It has no account, so one chosen before is dropped and the name can be typed again.
 */
export const PriorLeaverToggle = ({ form, isDisabled, onChanged }: IPriorLeaverToggleProps) => {
  const { t } = useTranslation('employee');
  return (
    <label className={cn(styles.headerAside, 'mindra-text-sm-regular')}>
      <Controller
        control={form.control}
        name="isPriorLeaver"
        render={({ field }) => (
          <Checkbox
            checked={field.value}
            disabled={isDisabled}
            onChange={(event) => {
              field.onChange(event.target.checked);
              if (event.target.checked) form.setValue('userId', '');
              onChanged();
            }}
          />
        )}
      />
      {t('form.isPriorLeaver', { date: formatIsoAsVnDate(FINNY_ADOPTION_DATE) })}
    </label>
  );
};
