import { useTranslation } from 'react-i18next';

import { Button, Callout, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

import {
  useCreateSampleEntryMutation,
  useExpenseItemChoices,
  useLineAccountChoicesQuery,
  useNextSampleEntryCodeQuery,
  useUpdateSampleEntryMutation,
  useVoucherTypeChoicesQuery,
} from '../hooks';
import { isSampleEntryCodeLocked, toSampleEntryInput } from '../sample-entry-view';
import { useSampleEntryErrorText } from '../use-sample-entry-error-text';
import { useSampleEntryForm } from '../use-sample-entry-form';
import { SampleEntryFormShell } from './sample-entry-form-shell';

import type { ISampleEntry } from '@finny/shared';

import type { ISampleEntryChoices } from './sample-entry-form-shell';

interface IFormProps {
  choices: ISampleEntryChoices;
  onClose: () => void;
  onSaved: (saved: ISampleEntry) => void;
}

const AddSampleEntryForm = ({
  choices,
  nextCode,
  onClose,
  onSaved,
}: IFormProps & { nextCode: string }) => {
  const { t } = useTranslation('sampleEntry');
  const form = useSampleEntryForm(null, nextCode);
  const create = useCreateSampleEntryMutation(onSaved);
  return (
    <SampleEntryFormShell
      choices={choices}
      entry={null}
      error={create.error}
      form={form}
      isCodeLocked={false}
      isPending={create.isPending}
      onClose={onClose}
      onSave={(values) => create.mutate(toSampleEntryInput(values))}
      title={t('dialog.addTitle')}
    />
  );
};

const EditSampleEntryForm = ({
  choices,
  entry,
  onClose,
  onSaved,
}: IFormProps & { entry: ISampleEntry }) => {
  const { t } = useTranslation('sampleEntry');
  const form = useSampleEntryForm(entry, '');
  const update = useUpdateSampleEntryMutation(onSaved);
  const handleSave = (values: Parameters<typeof toSampleEntryInput>[0]): void => {
    const input = { ...toSampleEntryInput(values), expectedUpdatedAt: entry.updatedAt };
    update.mutate({ id: entry.id, input });
  };
  return (
    <SampleEntryFormShell
      choices={choices}
      entry={entry}
      error={update.error}
      form={form}
      isCodeLocked={isSampleEntryCodeLocked(entry)}
      isPending={update.isPending}
      onClose={onClose}
      onSave={handleSave}
      title={t('dialog.editTitle', { code: entry.code })}
    />
  );
};

interface ISampleEntryFormDialogProps {
  /** `null` on "Thêm nghiệp vụ mẫu". */
  entry: ISampleEntry | null;
  onClose: () => void;
  onSaved: (saved: ISampleEntry) => void;
}

/**
 * "Thêm nghiệp vụ mẫu" and "Sửa" once the accounts, voucher types, expense items and, to add, the
 * next code are read (4.11 bước 2, 3); a failed read says so.
 */
export const SampleEntryFormDialog = ({ entry, onClose, onSaved }: ISampleEntryFormDialogProps) => {
  const { t } = useTranslation('sampleEntry');
  const errorText = useSampleEntryErrorText();
  const accounts = useLineAccountChoicesQuery(entry);
  const voucherTypes = useVoucherTypeChoicesQuery(entry);
  const expenseItems = useExpenseItemChoices(entry);
  const nextCode = useNextSampleEntryCodeQuery(entry === null);
  const reads = [accounts, voucherTypes, expenseItems, ...(entry ? [] : [nextCode])];
  const failed = reads.find((read) => read.isError);

  if (failed) {
    return (
      <Dialog open onOpenChange={onClose}>
        <DialogHeader>
          <DialogTitle>
            {entry ? t('dialog.editTitle', { code: entry.code }) : t('dialog.addTitle')}
          </DialogTitle>
        </DialogHeader>
        <Callout title={errorText(failed.error)} tone="destructive" />
        <DialogFooter>
          <Button onClick={onClose} variant="outline">
            {t('action.close')}
          </Button>
        </DialogFooter>
      </Dialog>
    );
  }
  if (!accounts.data || !voucherTypes.data || !expenseItems.data) return null;
  const choices = {
    accounts: accounts.data,
    voucherTypes: voucherTypes.data,
    expenseItems: expenseItems.choices,
  };
  const props = { choices, onClose, onSaved };
  if (entry) return <EditSampleEntryForm {...props} entry={entry} />;
  if (!nextCode.data) return null;
  return <AddSampleEntryForm {...props} nextCode={nextCode.data.code} />;
};
