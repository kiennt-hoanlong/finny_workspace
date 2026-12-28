import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion, ReadFailureDialog } from '@/features/approval';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import {
  useCashFlowMappingChoicesQuery,
  useCreateMappingMutation,
  useUpdateMappingMutation,
} from '../hooks';
import { useCashFlowMappingErrorText } from '../use-cash-flow-mapping-error-text';
import {
  useCashFlowMappingFieldErrors,
  useCashFlowMappingForm,
} from '../use-cash-flow-mapping-form';
import { CashFlowMappingFormFields } from './cash-flow-mapping-form-fields';
import styles from './cash-flow-mapping.module.css';

import type {
  ICashFlowMapping,
  ICashFlowMappingChoices,
  ICashFlowMappingInput,
} from '@finny/shared';

import type { ICashFlowMappingFormValues } from '../schemas';

interface ICashFlowMappingFormDialogProps {
  /** The row to edit; `null` adds one. */
  row: ICashFlowMapping | null;
  onClose: () => void;
  onSaved: (saved: ICashFlowMapping) => void;
}

interface ICashFlowMappingFormProps extends ICashFlowMappingFormDialogProps {
  choices: ICashFlowMappingChoices;
}

/**
 * "Thêm dòng" and "Sửa" (4.19 bước 4 đến 6; Figma 757:32430). A refusal stays in the dialog with
 * what was chosen; "Hủy" or Esc after a choice asks first (QT-93 i).
 */
const CashFlowMappingForm = ({ row, choices, onClose, onSaved }: ICashFlowMappingFormProps) => {
  const { t } = useTranslation('cashFlowMapping');
  const form = useCashFlowMappingForm(row);
  const create = useCreateMappingMutation(onSaved);
  const update = useUpdateMappingMutation(onSaved);
  const [isAskingToLeave, setIsAskingToLeave] = useState(false);
  const save = row ? update : create;
  // What the last "Lưu" sent, so a refusal under a field goes once that field changes.
  const [sentValues, setSentValues] = useState<ICashFlowMappingFormValues | null>(null);
  const errors = useCashFlowMappingFieldErrors(form, save.error, sentValues);
  // Read during render: react-hook-form only tracks the parts of formState read here.
  const { isDirty } = form.formState;

  const handleSave = (input: ICashFlowMappingInput): void => {
    setSentValues(form.getValues());
    if (row) update.mutate({ id: row.id, input: { ...input, expectedUpdatedAt: row.updatedAt } });
    else create.mutate(input);
  };
  const handleCancel = (): void => {
    if (isDirty) setIsAskingToLeave(true);
    else onClose();
  };

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={handleCancel}>
        <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
          <DialogHeader>
            <DialogTitle>{t(row ? 'dialog.editTitle' : 'dialog.addTitle')}</DialogTitle>
            <DialogDescription>{t('dialog.description')}</DialogDescription>
          </DialogHeader>
          <CashFlowMappingFormFields
            choices={choices}
            form={form}
            propsOf={errors.propsOf}
            row={row}
          />
          {errors.refusal ? <Callout title={errors.refusal} tone="destructive" /> : null}
          <DialogFooter>
            <Button onClick={handleCancel} type="button" variant="outline">
              {t('action.cancel')}
            </Button>
            <Button disabled={save.isPending} type="submit">
              {t('action.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion
        isOpen={isAskingToLeave}
        onLeave={onClose}
        onStay={() => setIsAskingToLeave(false)}
      />
    </>
  );
};

/**
 * Opens once the lines and sample transactions to choose from are read; a read that fails says so
 * in the place of the form.
 */
export const CashFlowMappingFormDialog = (props: ICashFlowMappingFormDialogProps) => {
  const { t } = useTranslation('cashFlowMapping');
  const errorText = useCashFlowMappingErrorText();
  const { row, onClose } = props;
  const { data, error, refetch } = useCashFlowMappingChoicesQuery();
  if (data) return <CashFlowMappingForm {...props} choices={data} />;
  if (!error) return null;
  return (
    <ReadFailureDialog
      closeLabel={t('action.cancel')}
      describeError={errorText}
      error={error}
      onClose={onClose}
      title={t(row ? 'dialog.editTitle' : 'dialog.addTitle')}
      onRetry={() => {
        void refetch();
      }}
    />
  );
};
