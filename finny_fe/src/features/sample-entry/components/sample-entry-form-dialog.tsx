import { useTranslation } from 'react-i18next';

import { ReadFailureDialog } from '@/features/approval';
import { useKeptRead } from '@/lib';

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
 * next code are read (4.11 bước 2, 3); a failed read says so. Once open, it stays open when reading
 * them again fails: what was read is still there to choose from.
 */
export const SampleEntryFormDialog = ({ entry, onClose, onSaved }: ISampleEntryFormDialogProps) => {
  const { t } = useTranslation('sampleEntry');
  const errorText = useSampleEntryErrorText();
  const accounts = useKeptRead(useLineAccountChoicesQuery(entry));
  const voucherTypes = useKeptRead(useVoucherTypeChoicesQuery(entry));
  const { choices: expenseItemChoices, ...expenseItemQuery } = useExpenseItemChoices(entry);
  const expenseItems = useKeptRead(expenseItemQuery);
  const nextCode = useKeptRead(useNextSampleEntryCodeQuery(entry === null));
  const reads = [accounts, voucherTypes, expenseItems, ...(entry ? [] : [nextCode])];
  const failures = reads.flatMap(({ failure }) => failure ?? []);
  const [failure] = failures;
  const handleRetry = (): void => failures.forEach(({ onRetry }) => onRetry());

  if (failure) {
    return (
      <ReadFailureDialog
        closeLabel={t('action.close')}
        describeError={errorText}
        error={failure.error}
        onClose={onClose}
        onRetry={handleRetry}
        title={entry ? t('dialog.editTitle', { code: entry.code }) : t('dialog.addTitle')}
      />
    );
  }
  if (!accounts.data || !voucherTypes.data || !expenseItems.data) return null;
  const choices = {
    accounts: accounts.data,
    voucherTypes: voucherTypes.data,
    expenseItems: expenseItemChoices,
  };
  const props = { choices, onClose, onSaved };
  if (entry) return <EditSampleEntryForm {...props} entry={entry} />;
  if (!nextCode.data) return null;
  return <AddSampleEntryForm {...props} nextCode={nextCode.data.code} />;
};
