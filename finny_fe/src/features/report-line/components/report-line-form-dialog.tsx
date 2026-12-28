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
  useAccountsQuery,
  useCreateReportLineAccountMutation,
  useUpdateReportLineAccountMutation,
} from '../hooks';
import { useReportLineErrorText } from '../use-report-line-error-text';
import { useReportLineFieldErrors, useReportLineForm } from '../use-report-line-form';
import { ReportLineFormFields } from './report-line-form-fields';
import styles from './report-line.module.css';

import type { IReportLine, IReportLineAccount, IReportLineAccountInput } from '@finny/shared';

import type { TAccountRow } from '../report-line-view';
import type { IReportLineAccountFormValues } from '../schemas';

interface IReportLineFormDialogProps {
  line: IReportLine;
  /** The row to edit; `null` adds one. */
  row: IReportLineAccount | null;
  onClose: () => void;
  onSaved: (saved: IReportLineAccount) => void;
}

interface IReportLineFormProps extends IReportLineFormDialogProps {
  accounts: TAccountRow[];
}

/**
 * "Thêm dòng" and "Sửa" (4.5 bước 4 đến 6; Figma 673:139320). A refusal stays in the dialog with
 * what was typed; "Hủy" or Esc after a choice asks first (QT-93 i).
 */
const ReportLineForm = ({ line, row, accounts, onClose, onSaved }: IReportLineFormProps) => {
  const { t } = useTranslation('reportLine');
  const form = useReportLineForm(row);
  const create = useCreateReportLineAccountMutation(onSaved);
  const update = useUpdateReportLineAccountMutation(onSaved);
  const [isAskingToLeave, setIsAskingToLeave] = useState(false);
  const save = row ? update : create;
  // What the last "Lưu" sent, so a refusal under a field goes once that field changes.
  const [sentValues, setSentValues] = useState<IReportLineAccountFormValues | null>(null);
  const errors = useReportLineFieldErrors(form, save.error, sentValues);
  // Read during render: react-hook-form only tracks the parts of formState read here.
  const { isDirty } = form.formState;

  const handleSave = (input: IReportLineAccountInput): void => {
    setSentValues(form.getValues());
    if (row) {
      update.mutate({
        lineId: line.id,
        id: row.id,
        input: { ...input, expectedUpdatedAt: row.updatedAt },
      });
    } else {
      create.mutate({ lineId: line.id, input });
    }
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
          <ReportLineFormFields
            accounts={accounts}
            errors={errors}
            form={form}
            line={line}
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
 * Opens once the chart is read: the methods and terms offered follow the account of the row. A read
 * that fails says so in the place of the form.
 */
export const ReportLineFormDialog = (props: IReportLineFormDialogProps) => {
  const { t } = useTranslation('reportLine');
  const errorText = useReportLineErrorText();
  const { row, onClose } = props;
  const { data, error, refetch } = useAccountsQuery();
  if (data) return <ReportLineForm {...props} accounts={data} />;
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
