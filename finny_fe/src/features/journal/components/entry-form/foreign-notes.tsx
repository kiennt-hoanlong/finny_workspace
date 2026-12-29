import { useTranslation } from 'react-i18next';

import { Button, cn } from '@mindra-ui';

import styles from './entry-lines.module.css';

import type { TForeignLinesApi } from './use-foreign-lines';

interface IForeignNotesProps {
  foreign: Pick<TForeignLinesApi, 'sourceNotes' | 'askAgain'>;
  /** The table has the column of the indicators. */
  hasCashFlow: boolean;
}

/**
 * Under the table of a foreign currency (design 4.2, USD): what each fund source paid out of at "Ghi
 * sổ" holds, or that it could not be read and how to ask again; then how the indicators are filled in.
 */
export const ForeignNotes = ({ foreign, hasCashFlow }: IForeignNotesProps) => {
  const { t } = useTranslation(['journal', 'common']);
  return (
    <div className={cn(styles.notes, 'mindra-text-xs-regular')}>
      {foreign.sourceNotes.map(({ fundSourceId, text, isFailed }) =>
        isFailed ? (
          <div key={fundSourceId} className={styles.failedNote} role="alert">
            <p>{text}</p>
            <Button onClick={() => foreign.askAgain(fundSourceId)} size="sm" variant="outline">
              {t('common:error.retry')}
            </Button>
          </div>
        ) : (
          <p key={fundSourceId}>{text}</p>
        ),
      )}
      {hasCashFlow ? <p>{t('entryForm.foreign.cashFlowNote')}</p> : null}
    </div>
  );
};
