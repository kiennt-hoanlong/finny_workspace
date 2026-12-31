import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { GridCell, GridRow } from '@mindra-ui';

import { HistoryComparison } from './history-comparison';
import styles from './record-history.module.css';

import type { IRecordHistoryEntry } from '@finny/shared';

import type { TFormatHistoryChange, TFormatHistoryKey } from '../types';

interface IHistoryMilestoneProps {
  entry: IRecordHistoryEntry;
  isOpen: boolean;
  onToggle: () => void;
  formatChange: TFormatHistoryChange;
  formatKey?: TFormatHistoryKey;
}

/** The five columns of the table a milestone is drawn in. */
export const HISTORY_COLUMN_COUNT = 5;

/**
 * One milestone: one save, whatever the number of fields it changed (FIN-21 UC-03 step 2). Its
 * first row tells the moment and the person; pressing the moment opens the comparison under it
 * (step 3). Whoever may not read its values is told so in their place (E3, MSG-CHUNG-56).
 */
export const HistoryMilestone = ({
  entry,
  isOpen,
  onToggle,
  formatChange,
  formatKey,
}: IHistoryMilestoneProps) => {
  const { t } = useTranslation('common');
  const comparisonId = useId();
  const moment = formatVnDateTime(new Date(entry.occurredAt));
  const actor = entry.actorName ?? t('history.system');
  const { comparison } = entry;
  const [first, ...rest] = entry.changes.map(formatChange);

  if (entry.isValueHidden || first === undefined) {
    return (
      <GridRow>
        <GridCell>{moment}</GridCell>
        <GridCell>{actor}</GridCell>
        <GridCell>{t(`history.action.${entry.action}`, { defaultValue: entry.action })}</GridCell>
        <GridCell className={styles.hidden} colSpan={2}>
          {entry.isValueHidden ? t('history.valueHidden') : null}
        </GridCell>
      </GridRow>
    );
  }

  return (
    <>
      <GridRow>
        <GridCell>
          {comparison === null ? (
            moment
          ) : (
            <button
              aria-controls={isOpen ? comparisonId : undefined}
              aria-expanded={isOpen}
              className={styles.toggle}
              onClick={onToggle}
              title={t(isOpen ? 'history.comparison.hide' : 'history.comparison.show')}
              type="button"
            >
              {moment}
            </button>
          )}
        </GridCell>
        <GridCell>{actor}</GridCell>
        <GridCell>{first.change}</GridCell>
        <GridCell>{first.before}</GridCell>
        <GridCell>{first.after}</GridCell>
      </GridRow>
      {rest.map((text, index) => (
        // The changes of one save, in the order of the form: the order is their identity.
        <GridRow key={`${text.change}-${String(index)}`} className={styles.continued}>
          <GridCell colSpan={2} />
          <GridCell>{text.change}</GridCell>
          <GridCell>{text.before}</GridCell>
          <GridCell>{text.after}</GridCell>
        </GridRow>
      ))}
      {isOpen && comparison !== null ? (
        <GridRow className={styles.continued}>
          <GridCell colSpan={HISTORY_COLUMN_COUNT} id={comparisonId}>
            <HistoryComparison
              formatChange={formatChange}
              formatKey={formatKey}
              rows={comparison}
            />
          </GridCell>
        </GridRow>
      ) : null}
    </>
  );
};
