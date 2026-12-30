import { useTranslation } from 'react-i18next';

import { Button, cn } from '@mindra-ui';

import styles from './entry-lines.module.css';

import type { TDueDatesApi } from './use-due-dates';

interface IDueDateNoteProps {
  dueDates: Pick<TDueDatesApi, 'isFailed' | 'lack' | 'askAgain'>;
}

/** Under the table: what the due dates wait for could not be read, and how to ask for it again. */
export const DueDateNote = ({ dueDates }: IDueDateNoteProps) => {
  const { t } = useTranslation(['journal', 'common']);
  if (!dueDates.isFailed) return null;
  return (
    <div className={cn(styles.failedNote, 'mindra-text-xs-regular')} role="alert">
      <p>
        {dueDates.lack === 'accounts'
          ? t('entryForm.lines.dueDateAccountsFailed')
          : t('entryForm.lines.dueDateFailed')}
      </p>
      <Button onClick={dueDates.askAgain} size="sm" variant="outline">
        {t('common:error.retry')}
      </Button>
    </div>
  );
};
