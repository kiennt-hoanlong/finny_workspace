import { CASH_SOURCE_CODE_MAX_LENGTH, CASH_SOURCE_NAME_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { cn, Field, FieldError, FieldLabel, Input, LimitedInput } from '@mindra-ui';

import styles from './cash-source.module.css';

import type { ICashSourceFieldsProps } from '../types-form';

/**
 * "Công ty", "Mã nguồn tiền" and "Tên nguồn tiền" (Bảng 4.16 rows 1 to 3). The code never changes
 * once the source exists (issue #23); an inactive source keeps to its name (issue #20).
 */
export const CashSourceIdentityFields = ({ form, rules, errorOf }: ICashSourceFieldsProps) => {
  const { t } = useTranslation('cashSource');
  const companyName = useSessionQuery().data?.activeCompany?.name ?? '';

  return (
    <>
      <Field>
        <FieldLabel className={styles.required} htmlFor="cash-source-company">
          {t('field.company')}
        </FieldLabel>
        <Input readOnly className={styles.readOnly} id="cash-source-company" value={companyName} />
      </Field>
      <Field data-invalid={Boolean(errorOf('code'))}>
        <FieldLabel className={styles.required} htmlFor="cash-source-code">
          {t('field.code')}
        </FieldLabel>
        <LimitedInput
          aria-invalid={Boolean(errorOf('code'))}
          className={cn(rules.isEdit && styles.readOnly)}
          cutNote={t('error.codeCut')}
          id="cash-source-code"
          maxLength={CASH_SOURCE_CODE_MAX_LENGTH}
          readOnly={rules.isEdit}
          {...form.register('code')}
        />
        <FieldError>{errorOf('code')}</FieldError>
      </Field>
      <Field className={styles.wide} data-invalid={Boolean(errorOf('name'))}>
        <FieldLabel className={styles.required} htmlFor="cash-source-name">
          {t('field.name')}
        </FieldLabel>
        <LimitedInput
          aria-invalid={Boolean(errorOf('name'))}
          cutNote={t('error.nameCut')}
          id="cash-source-name"
          maxLength={CASH_SOURCE_NAME_MAX_LENGTH}
          {...form.register('name')}
        />
        <FieldError>{errorOf('name')}</FieldError>
      </Field>
    </>
  );
};
