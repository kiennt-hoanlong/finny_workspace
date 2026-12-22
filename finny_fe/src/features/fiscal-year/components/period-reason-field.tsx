import { PERIOD_LOCK_REASON_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ApprovalTextField } from '@/features/approval';
import { cn, Field, FieldLabel, Input } from '@mindra-ui';

import styles from './fiscal-year.module.css';

import type { ComponentProps } from 'react';

interface IPeriodReadOnlyFieldsProps {
  /** `MM/YYYY`. */
  period: string;
  /** "Khóa kỳ" or "Mở lại kỳ", by the button pressed. */
  action: string;
}

/** Bảng 4.4 rows 1 and 2: the period of the row and the deed, read only. */
export const PeriodReadOnlyFields = ({ period, action }: IPeriodReadOnlyFieldsProps) => {
  const { t } = useTranslation('fiscalYear');

  return (
    <div className={styles.formFields}>
      <Field>
        <FieldLabel className={styles.required} htmlFor="period-dialog-period">
          {t('periodLock.periodField')}
        </FieldLabel>
        <Input readOnly className={styles.readOnly} id="period-dialog-period" value={period} />
      </Field>
      <Field>
        <FieldLabel className={styles.required} htmlFor="period-dialog-action">
          {t('periodLock.actionField')}
        </FieldLabel>
        <Input readOnly className={styles.readOnly} id="period-dialog-action" value={action} />
      </Field>
    </div>
  );
};

type TPeriodReasonFieldProps = Omit<ComponentProps<'textarea'>, 'id'> & {
  errorText: string | undefined;
  hint?: string;
  isRequired?: boolean;
};

/**
 * Bảng 4.4 row 3, "Lý do": several lines, up to 1.000 characters; a longer paste is cut and says
 * so (FIN-01 mục 6 dòng 22 d).
 */
export const PeriodReasonField = ({ hint, ...props }: TPeriodReasonFieldProps) => {
  const { t } = useTranslation('fiscalYear');

  return (
    <div>
      <ApprovalTextField
        cutNote={t('periodLock.reasonCut')}
        id="period-dialog-reason"
        label={t('periodLock.reason')}
        maxLength={PERIOD_LOCK_REASON_MAX_LENGTH}
        {...props}
      />
      {hint && !props.errorText ? (
        <p className={cn(styles.muted, 'mindra-text-xs-regular')}>{hint}</p>
      ) : null}
    </div>
  );
};
