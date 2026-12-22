import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog } from '@/features/approval';

import { useDeactivateSampleEntryMutation, useDeleteSampleEntryMutation } from '../hooks';
import { getRowAfterRemoval, getSampleEntryActions } from '../sample-entry-view';
import { useSampleEntryErrorText } from '../use-sample-entry-error-text';
import { SampleEntryDetailDialog } from './sample-entry-detail-dialog';
import { SampleEntryFormDialog } from './sample-entry-form-dialog';

import type { ISampleEntry } from '@finny/shared';

import type { TSampleEntryAction } from '../sample-entry-view';
import type { TSampleEntryActions } from '../use-sample-entry-actions';

interface IEntryDialogProps {
  entry: ISampleEntry;
  actions: TSampleEntryActions;
}

/** Luồng ngừng dùng bước 1: asked first (QT-93 d), the button not red as it can be undone. */
const DeactivateQuestion = ({ entry, actions }: IEntryDialogProps) => {
  const { t } = useTranslation('sampleEntry');
  const errorText = useSampleEntryErrorText();
  const deactivate = useDeactivateSampleEntryMutation((saved) =>
    actions.finish('notice.deactivated', saved, saved.id),
  );
  return (
    <ConfirmQuestionDialog
      isOpen
      confirmLabel={t('action.deactivate')}
      consequence={t('dialog.deactivateConsequence')}
      errorText={deactivate.error ? errorText(deactivate.error) : null}
      isPending={deactivate.isPending}
      onCancel={actions.close}
      onConfirm={() => deactivate.mutate(entry.id)}
      question={t('dialog.deactivateQuestion', { code: entry.code })}
    />
  );
};

/** Luồng xóa bước 2: asked, "Xóa" in red; the row above is selected after (QT-93 b). */
const DeleteQuestion = ({ entry, actions, rows }: IEntryDialogProps & { rows: ISampleEntry[] }) => {
  const { t } = useTranslation('sampleEntry');
  const errorText = useSampleEntryErrorText();
  const remove = useDeleteSampleEntryMutation(() =>
    actions.finish('notice.deleted', entry, getRowAfterRemoval(rows, entry.id)),
  );
  return (
    <ConfirmQuestionDialog
      isDestructive
      isOpen
      confirmLabel={t('action.delete')}
      consequence={t('dialog.deleteConsequence')}
      errorText={remove.error ? errorText(remove.error) : null}
      isPending={remove.isPending}
      onCancel={actions.close}
      onConfirm={() => remove.mutate(entry.id)}
      question={t('dialog.deleteQuestion', { code: entry.code })}
    />
  );
};

interface ISampleEntryDialogsProps {
  actions: TSampleEntryActions;
  /** The rows in the order shown, to select the one above a deleted row. */
  rows: ISampleEntry[];
  canUpdate: boolean;
  canDelete: boolean;
}

/** The dialog a press on the list opened, and the sentence of each when it is done. */
export const SampleEntryDialogs = ({
  actions,
  rows,
  canUpdate,
  canDelete,
}: ISampleEntryDialogsProps) => {
  const { dialog } = actions;
  if (dialog === null) return null;
  if (dialog.kind === 'add') {
    return (
      <SampleEntryFormDialog
        entry={null}
        onClose={actions.close}
        onSaved={(saved) => actions.finish('notice.added', saved, saved.id)}
      />
    );
  }
  const { entry } = dialog;
  switch (dialog.kind) {
    case 'detail':
      return (
        <SampleEntryDetailDialog
          actions={getSampleEntryActions(entry, { canUpdate, canDelete })}
          entry={entry}
          onAction={(action: TSampleEntryAction) => actions.handleAction(action, entry)}
          onClose={actions.close}
        />
      );
    case 'edit':
      return (
        <SampleEntryFormDialog
          entry={entry}
          onClose={actions.close}
          onSaved={(saved) => actions.finish('notice.saved', saved, saved.id)}
        />
      );
    case 'deactivate':
      return <DeactivateQuestion actions={actions} entry={entry} />;
    default:
      return <DeleteQuestion actions={actions} entry={entry} rows={rows} />;
  }
};
