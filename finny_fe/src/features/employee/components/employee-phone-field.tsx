import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Input } from '@mindra-ui';

import type { IEmployeeDetail } from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { TEmployeeFormInput, TEmployeeFormValues } from '../schemas';

interface IEmployeePhoneFieldProps {
  form: UseFormReturn<TEmployeeFormValues, unknown, TEmployeeFormInput>;
  employee: IEmployeeDetail;
}

/**
 * "Số điện thoại" of the account linked to the record, to read only (Bảng 4.8 dòng 7a). It is no
 * field of the form, so a save never sends it. Another account chosen has a number of its own,
 * which shows once it is linked.
 */
export const EmployeePhoneField = ({ form, employee: { user } }: IEmployeePhoneFieldProps) => {
  const { t } = useTranslation('employee');
  const userId = useWatch({ control: form.control, name: 'userId' });
  const phone = user?.id === userId ? user.phone : null;
  return (
    <Field>
      <FieldLabel htmlFor="employee-phone">{t('form.phone')}</FieldLabel>
      <Input readOnly id="employee-phone" value={phone ?? ''} />
    </Field>
  );
};
