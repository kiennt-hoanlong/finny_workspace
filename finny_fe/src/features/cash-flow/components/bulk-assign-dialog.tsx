import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Select,
} from '@mindra-ui';

import { useBulkAssign } from '../use-bulk-assign';
import { isForbidden, useCashFlowRefusal } from '../use-cash-flow-refusal';
import { useIndicatorChoices } from '../use-indicator-choices';
import styles from './cash-flow.module.css';
import { indicatorOptions } from './indicator-options';
import { ReasonField } from './reason-field';

import type { ICashFlowLineRef } from '@finny/shared';

interface IBulkAssignDialogProps {
  /** The rows ticked; `null` while the box is closed. */
  items: ICashFlowLineRef[] | null;
  onClose: () => void;
  onAssigned: () => void;
  onForbidden: () => void;
}

type TBulkAssignFormProps = Omit<IBulkAssignDialogProps, 'items'> & { items: ICashFlowLineRef[] };

/** Lives only while the box is open, and what was chosen in it. */
const BulkAssignForm = ({ items, onClose, onAssigned, onForbidden }: TBulkAssignFormProps) => {
  const { t } = useTranslation('cashFlow');
  const id = useId();
  const refusal = useCashFlowRefusal();
  const indicators = useIndicatorChoices();
  const { form, save, isSaving, error } = useBulkAssign({ items, onAssigned, onForbidden });
  const choiceError = form.formState.errors.choice?.message;

  return (
    <form noValidate className={styles.dialogForm} onSubmit={save}>
      <DialogHeader>
        <DialogTitle>{t('bulk.title')}</DialogTitle>
        <DialogDescription>{t('bulk.description', { count: items.length })}</DialogDescription>
      </DialogHeader>
      {error && !isForbidden(error) ? <Callout title={refusal(error)} tone="destructive" /> : null}
      <div className={styles.fields}>
        <Field data-invalid={Boolean(choiceError)}>
          <FieldLabel className={styles.required} htmlFor={`${id}-choice`}>
            {t('bulk.indicator')}
          </FieldLabel>
          <Select
            aria-invalid={Boolean(choiceError)}
            aria-required="true"
            className={styles.select}
            id={`${id}-choice`}
            {...form.register('choice')}
          >
            {indicatorOptions(indicators.choices, t('form.choose'))}
          </Select>
          {choiceError ? <FieldError>{t(choiceError)}</FieldError> : null}
        </Field>
        <ReasonField
          error={form.formState.errors.reason?.message}
          registration={form.register('reason')}
        />
      </div>
      <DialogFooter className={styles.dialogFooter}>
        <Button onClick={onClose} type="button" variant="outline">
          {t('form.close')}
        </Button>
        <Button disabled={isSaving} type="submit">
          {isSaving ? t('form.saving') : t('form.save')}
        </Button>
      </DialogFooter>
    </form>
  );
};

/** "Gán chỉ tiêu cho các dòng đã chọn" (FIN-13 UC 4.14 bước 5; Figma 743:76196). */
export const BulkAssignDialog = ({ items, ...props }: IBulkAssignDialogProps) => (
  <Dialog onOpenChange={props.onClose} open={items !== null}>
    {items === null ? null : <BulkAssignForm items={items} {...props} />}
  </Dialog>
);
