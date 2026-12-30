import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { ReadGateDialog } from '@/features/approval';
import { useFormLeave } from '@/lib';
import { Field, FieldError, FieldLabel, Select } from '@mindra-ui';

import { useBulkAssign } from '../use-bulk-assign';
import { isForbidden, useCashFlowRefusal } from '../use-cash-flow-refusal';
import { useIndicatorChoices } from '../use-indicator-choices';
import { CashFlowFormDialog } from './cash-flow-form-dialog';
import styles from './cash-flow.module.css';
import { indicatorOptions } from './indicator-options';
import { ReasonField } from './reason-field';

import type { ICashFlowLineView } from '@finny/shared';

import type { TIndicatorChoices } from '../use-indicator-choices';

interface IBulkAssignDialogProps {
  /** The rows ticked; `null` while the box is closed. */
  lines: ICashFlowLineView[] | null;
  onClose: () => void;
  onAssigned: () => void;
  onForbidden: () => void;
}

type TOpenDialogProps = Omit<IBulkAssignDialogProps, 'lines'> & { lines: ICashFlowLineView[] };

interface IBulkAssignFormProps extends TOpenDialogProps {
  indicators: TIndicatorChoices;
}

/** One indicator and one "Lý do" for every row ticked. */
const BulkAssignForm = ({
  lines,
  indicators,
  onClose,
  onAssigned,
  onForbidden,
}: IBulkAssignFormProps) => {
  const { t } = useTranslation('cashFlow');
  const id = useId();
  const describeRefusal = useCashFlowRefusal('bulk');
  const { form, save, count, hasLockedLine, isSaving, error } = useBulkAssign({
    lines,
    onAssigned,
    onForbidden,
  });
  const { errors, isDirty } = form.formState;
  const { requestClose, question } = useFormLeave({ isDirty, onClose });
  const label = t('bulk.indicator');
  const choiceError = errors.choice?.message;

  return (
    <CashFlowFormDialog
      description={hasLockedLine ? t('bulk.hasLocked', { count }) : undefined}
      isSaving={isSaving}
      onCancel={requestClose}
      onSubmit={save}
      question={question}
      refusal={error && !isForbidden(error) ? describeRefusal(error) : null}
      title={t('bulk.title')}
      width="bulk"
    >
      <Field data-invalid={Boolean(choiceError)}>
        <FieldLabel className={styles.required} htmlFor={`${id}-choice`}>
          {label}
        </FieldLabel>
        <Select
          aria-describedby={choiceError ? `${id}-error` : undefined}
          aria-invalid={Boolean(choiceError)}
          aria-required="true"
          className={styles.select}
          id={`${id}-choice`}
          {...form.register('choice')}
        >
          {indicatorOptions(indicators.choices, t('form.choose'))}
        </Select>
        {choiceError ? (
          <FieldError id={`${id}-error`}>{t(choiceError, { field: label })}</FieldError>
        ) : null}
      </Field>
      <ReasonField error={errors.reason?.message} registration={form.register('reason')} />
    </CashFlowFormDialog>
  );
};

/** Lives only while the box is open, and what was chosen in it. */
const OpenDialog = ({ onClose, ...rest }: TOpenDialogProps) => {
  const { t } = useTranslation('cashFlow');
  const describeFailure = useCashFlowRefusal('read');
  const indicators = useIndicatorChoices();

  if (indicators.read.data) {
    return <BulkAssignForm indicators={indicators} onClose={onClose} {...rest} />;
  }
  return (
    <ReadGateDialog
      closeLabel={t('form.close')}
      describeError={describeFailure}
      onClose={onClose}
      reads={[indicators.read]}
      title={t('bulk.title')}
    />
  );
};

/** "Gán chỉ tiêu cho các dòng đã chọn" (FIN-13 UC 4.14 bước 5; Figma 1665:234517). */
export const BulkAssignDialog = ({ lines, ...rest }: IBulkAssignDialogProps) =>
  lines === null ? null : <OpenDialog lines={lines} {...rest} />;
