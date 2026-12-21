import { useTranslation } from 'react-i18next';

import { Callout, cn, FieldError } from '@mindra-ui';

import { AttachmentPicker } from '../pickers';
import { EntryCard } from './entry-card';
import { CreateOnlyNotice, EntryFormActions } from './entry-form-actions';
import styles from './entry-form.module.css';
import linesStyles from './entry-lines.module.css';
import { ReversalDraftFields } from './reversal-draft-fields';
import { showOnScreen } from './show-on-screen';
import { useReversalDraftForm } from './use-reversal-draft-form';

import type { IJournalEntryDetail, IJournalEntryLine } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TEntrySaving } from './use-entry-save';

interface IReversalDraftFormProps {
  /** The draft reversal the form is filled from. */
  entry: IJournalEntryDetail;
  saving: TEntrySaving;
  cancelTo: string;
  renderLines: (lines: IJournalEntryLine[]) => ReactNode;
}

/**
 * "Sửa bút toán nháp" of a reversal that could not be posted when it was made: only what the server
 * takes can be typed. Not drawn yet: the boxes and the words are those of the page "Đảo bút toán"
 * (Figma 738:43414) until it is.
 */
export const ReversalDraftForm = ({
  entry,
  saving,
  cancelTo,
  renderLines,
}: IReversalDraftFormProps) => {
  const { t } = useTranslation(['journal', 'journalAmend']);
  const draft = useReversalDraftForm(entry, saving);
  const { report } = draft;
  const noteClass = cn(styles.note, 'mindra-text-xs-regular');

  return (
    <form noValidate className={styles.form} onSubmit={draft.save('draft')}>
      <CreateOnlyNotice />
      <ReversalDraftFields draft={draft} entry={entry} />
      {report.notice ? (
        <Callout ref={showOnScreen} title={t('entryForm.saveFailed.title')} tone="destructive">
          {report.notice}
        </Callout>
      ) : null}
      <EntryCard
        aside={<p className={noteClass}>{t('journalAmend:reverse.linesNote')}</p>}
        title={t('journalAmend:reverse.linesTitle')}
      >
        {renderLines(entry.lines)}
        {report.lineTexts.length > 0 ? (
          <div className={styles.attachments}>
            <ul className={cn(linesStyles.problems, 'mindra-text-xs-regular')} role="alert">
              {report.lineTexts.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </EntryCard>
      <EntryCard title={t('journalAmend:reverse.files')}>
        <div className={styles.attachments}>
          <AttachmentPicker buttonSide="end" isDisabled={saving.isSaving} uploads={draft.uploads} />
          <FieldError>
            {draft.lacksFiles ? t('entryForm.reversal.filesRequired') : undefined}
          </FieldError>
        </div>
      </EntryCard>
      <div className={styles.actions}>
        <EntryFormActions
          cancelTo={cancelTo}
          isBusy={draft.isBusy}
          onSaveAndPost={draft.save('post')}
        />
      </div>
    </form>
  );
};
