import { useTranslation } from 'react-i18next';

import { cn, formatVnNumber, Menu, MenuItem, MenuSeparator } from '@mindra-ui';

import { formatIndicator } from './cash-flow-choice';
import styles from './entry-lines.module.css';

import type { ICashFlowIndicatorLookup, ICodedRef } from '@finny/shared';

import type { ICashFlowNote, IDroppedIndicator } from './cash-flow-choice';

interface IIndicatorMenuProps {
  /** The cash line, as its sentence names it. */
  place: string;
  /** Chosen by the author; `null`: the one the system fills in stands. */
  chosen: ICodedRef | null;
  indicators: ICashFlowIndicatorLookup[];
  onChoose: (indicator: ICodedRef | null) => void;
}

/** "Đổi chỉ tiêu": the lines of B03 a cash line may take, and the way back to the mapping. */
const IndicatorMenu = ({ place, chosen, indicators, onChoose }: IIndicatorMenuProps) => {
  const { t } = useTranslation('journal');
  return (
    <Menu
      className={styles.indicators}
      trigger={
        <button
          aria-label={t('entryForm.cashFlow.changeOf', { place })}
          className={cn(styles.action, styles.changeIndicator)}
          type="button"
        >
          {t('entryForm.cashFlow.change')}
        </button>
      }
    >
      <MenuItem checked={chosen === null} onSelect={() => onChoose(null)} type="radio">
        {t('entryForm.cashFlow.mapped')}
      </MenuItem>
      <MenuSeparator />
      {indicators
        // A total adds others up: no money goes under it (UC 4.14, 4b).
        .filter(({ isTotal }) => !isTotal)
        .map(({ id, code, name }) => (
          <MenuItem
            key={id}
            checked={chosen?.id === id}
            onSelect={() => onChoose({ id, code, name })}
            type="radio"
          >
            {formatIndicator({ id, code, name })}
          </MenuItem>
        ))}
    </Menu>
  );
};

interface ICashFlowNotesProps {
  notes: ICashFlowNote[];
  /** Chosen by the author, and let go of as the lines changed. */
  dropped: IDroppedIndicator[];
  indicators: ICashFlowIndicatorLookup[];
  /** Left out: the indicators are only told, "Sửa chỉ tiêu" changes them (UC 4.14). */
  onChoose?: (note: ICashFlowNote, indicator: ICodedRef | null) => void;
}

/**
 * Under the table (design 4.2): the cash-flow indicator of the lines of a cash account, one sentence
 * for each a line has, which the author may change before the entry is posted (field 18), then those
 * they chose that no longer stand.
 */
export const CashFlowNotes = ({ notes, dropped, indicators, onChoose }: ICashFlowNotesProps) => {
  const { t } = useTranslation('journal');
  if (notes.length === 0 && dropped.length === 0) return null;

  const getLine = ({ row, accountCode }: Pick<ICashFlowNote, 'row' | 'accountCode'>): string =>
    t('entryForm.cashFlow.line', { lineNo: row + 1, account: accountCode });

  const getPlace = (note: ICashFlowNote): string =>
    note.isPart
      ? t('entryForm.cashFlow.part', {
          line: getLine(note),
          amount: formatVnNumber(note.amount, 0),
          contra: note.contraAccountText,
        })
      : getLine(note);

  const getSentence = ({ indicator, choice }: ICashFlowNote, place: string): string => {
    if (indicator === null) return t('entryForm.cashFlow.unclassified', { place });
    const values = { place, indicator: formatIndicator(indicator) };
    return choice ? t('entryForm.cashFlow.chosen', values) : t('entryForm.cashFlow.filled', values);
  };

  return (
    <ul className={cn(styles.notes, 'mindra-text-xs-regular')}>
      {notes.map((note) => {
        const { row, side, groupNo, indicator, choice } = note;
        const place = getPlace(note);
        return (
          <li key={`${row}-${side}-${groupNo}`}>
            <span className={cn(indicator === null && styles.unclassified)}>
              {getSentence(note, place)}
            </span>
            {onChoose ? (
              <IndicatorMenu
                chosen={choice?.indicator ?? null}
                indicators={indicators}
                onChoose={(chosen) => onChoose(note, chosen)}
                place={place}
              />
            ) : null}
          </li>
        );
      })}
      {dropped.map((choice) => {
        const { row, side, groupNo, contraAccountText, indicator } = choice;
        return (
          <li
            key={`${row}-${side}-${groupNo}-${contraAccountText}`}
            className={styles.unclassified}
          >
            {t('entryForm.cashFlow.dropped', {
              line: getLine(choice),
              indicator: formatIndicator(indicator),
              contra: contraAccountText,
            })}
          </li>
        );
      })}
    </ul>
  );
};
