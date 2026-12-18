import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { usePermission } from '@/features/access';
import { Button, buttonVariants, Callout, cn } from '@mindra-ui';

import { ACCOUNTING_PATH } from '../../config';
import styles from './entry-form.module.css';
import { JournalEntryForm } from './journal-entry-form';
import { useEntrySave } from './use-entry-save';

import type { IAccountingLookups, ICreateJournalEntryInput } from '@finny/shared';

import type { TEntryFormValues } from '../../form-schemas';
import type { IAttachmentFile } from '../pickers';
import type { IEntryDraftRef, TEntrySaveIntent } from './use-entry-save';

interface IEntryFormProps {
  lookups: IAccountingLookups;
  /** What the form opens with: a new entry, or one filled from another. */
  defaultValues: TEntryFormValues;
  /** Sent with the save of a form filled from another entry. */
  copyOf?: Pick<ICreateJournalEntryInput, 'copiedFromEntryId' | 'copyKind'>;
  /** The draft the form changes; none for a new entry. */
  draft?: IEntryDraftRef;
  /** The files the draft already has. */
  initialFiles?: IAttachmentFile[];
  /** Where "Hủy" leads: the page of the draft, or "Kế toán" for a new entry. */
  cancelTo?: string;
}

/**
 * "Thêm bút toán" and "Sửa bút toán nháp" of design 4.2: the form, then "Hủy", "Lưu và ghi sổ" for
 * who may post, and "Lưu nháp".
 */
export const EntryForm = ({
  lookups,
  defaultValues,
  copyOf,
  draft,
  initialFiles,
  cancelTo = ACCOUNTING_PATH,
}: IEntryFormProps) => {
  const { t } = useTranslation('journal');
  const saving = useEntrySave({ copyOf, draft });
  const canPost = usePermission(EAuditModule.Fin13, EPermissionAction.Post);
  const notice = canPost ? null : (
    <Callout title={t('entryForm.createOnly.title')} tone="info">
      {t('entryForm.createOnly.body')}
    </Callout>
  );

  return (
    <JournalEntryForm<TEntrySaveIntent>
      defaultValues={defaultValues}
      initialFiles={initialFiles}
      isSaving={saving.isSaving}
      lookups={lookups}
      notice={notice}
      onSave={saving.save}
      saveError={saving.error}
      submitIntent="draft"
      renderActions={({ save, isBusy }) => (
        <>
          <Link className={buttonVariants({ variant: 'outline' })} to={cancelTo}>
            {t('entryForm.actions.cancel')}
          </Link>
          {canPost ? (
            <Button disabled={isBusy} onClick={save('post')} variant="outline">
              {t('entryForm.actions.saveAndPost')}
            </Button>
          ) : null}
          <Button className={cn(isBusy && styles.busy)} disabled={isBusy} type="submit">
            {t('entryForm.actions.saveDraft')}
          </Button>
        </>
      )}
    />
  );
};
