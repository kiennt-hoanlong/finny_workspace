import { EJournalEntryInputMode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Button, cn } from '@mindra-ui';

import { isBlankEntryLine, isBlankEntryPair } from '../../form-schemas';
import { EntryCard } from './entry-card';
import styles from './entry-lines.module.css';
import { InputModeSwitch } from './input-mode-switch';
import { LineModeGrid } from './line-mode-grid';
import { PairModeGrid } from './pair-mode-grid';
import { useLineCatalogs } from './use-line-catalogs';

import type { IAccountingLookups } from '@finny/shared';

import type { IEntryFormReport } from './use-entry-form-report';
import type { TEntryLinesApi } from './use-entry-lines';
import type { TEntryPairsApi } from './use-entry-pairs';
import type { IEntryPreviewView } from './use-entry-preview';

interface IEntryLinesCardProps {
  mode: EJournalEntryInputMode;
  onModeChange: (mode: EJournalEntryInputMode) => void;
  lines: TEntryLinesApi;
  pairs: TEntryPairsApi;
  lookups: IAccountingLookups;
  currencyCode: string;
  preview: IEntryPreviewView;
  report: Pick<IEntryFormReport, 'invalidRows' | 'lineTexts'>;
}

/**
 * Card "Các dòng Nợ Có" of design 4.2: the way to type the rows, their table, then "Thêm dòng" and
 * what is said of the rows under it.
 */
export const EntryLinesCard = ({
  mode,
  onModeChange,
  lines,
  pairs,
  lookups,
  currencyCode,
  preview,
  report,
}: IEntryLinesCardProps) => {
  const { t } = useTranslation('journal');
  const catalogs = useLineCatalogs(lookups, currencyCode);
  const isPairMode = mode === EJournalEntryInputMode.Pair;
  const isLocked = isPairMode
    ? pairs.values.some((pair) => !isBlankEntryPair(pair))
    : lines.values.some((line) => !isBlankEntryLine(line));

  return (
    <EntryCard
      aside={<InputModeSwitch isLocked={isLocked} onChange={onModeChange} value={mode} />}
      title={t('entryForm.lines.title')}
    >
      <div className={styles.body}>
        <div className={styles.table}>
          {isPairMode ? (
            <PairModeGrid catalogs={catalogs} invalidRows={report.invalidRows} pairs={pairs} />
          ) : (
            <LineModeGrid
              catalogs={catalogs}
              contraTexts={preview.contraTexts}
              invalidRows={report.invalidRows}
              lines={lines}
            />
          )}
        </div>
        <div className={styles.after}>
          <Button onClick={isPairMode ? pairs.add : lines.add} size="sm" variant="outline">
            {t('entryForm.lines.add')}
          </Button>
          {isPairMode ? (
            <p className={cn(styles.notes, 'mindra-text-xs-regular')}>
              {t('entryForm.pairs.note')}
            </p>
          ) : null}
          {report.lineTexts.length > 0 ? (
            <ul className={cn(styles.problems, 'mindra-text-xs-regular')} role="alert">
              {report.lineTexts.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          ) : null}
          {preview.cashFlowNotes.length > 0 ? (
            <ul className={cn(styles.notes, 'mindra-text-xs-regular')}>
              {preview.cashFlowNotes.map(({ row, accountCode, indicator }) => (
                <li key={`${row}-${accountCode}`}>
                  {indicator
                    ? t('entryForm.lines.cashFlow', {
                        lineNo: row + 1,
                        account: accountCode,
                        indicator: `${indicator.code} ${indicator.name}`,
                      })
                    : t('entryForm.lines.cashFlowUnclassified', {
                        lineNo: row + 1,
                        account: accountCode,
                      })}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </EntryCard>
  );
};
