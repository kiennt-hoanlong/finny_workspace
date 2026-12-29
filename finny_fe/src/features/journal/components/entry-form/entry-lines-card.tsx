import {
  ACCOUNTING_CURRENCY,
  EJournalEntryInputMode,
  FOREIGN_AMOUNT_DECIMALS,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Button, cn } from '@mindra-ui';

import { isBlankEntryLine, isBlankEntryPair } from '../../form-schemas';
import { DueDateNote } from './due-date-note';
import { EntryCard } from './entry-card';
import styles from './entry-lines.module.css';
import { ForeignLineGrid } from './foreign-line-grid';
import { ForeignNotes } from './foreign-notes';
import { InputModeSwitch } from './input-mode-switch';
import { LineModeGrid } from './line-mode-grid';
import { PairModeGrid } from './pair-mode-grid';
import { useLineCatalogs } from './use-line-catalogs';

import type { IAccountingLookups } from '@finny/shared';

import type { TDueDatesApi } from './use-due-dates';
import type { IEntryFormReport } from './use-entry-form-report';
import type { TEntryLinesApi } from './use-entry-lines';
import type { TEntryPairsApi } from './use-entry-pairs';
import type { IEntryPreviewView } from './use-entry-preview';
import type { TForeignLinesApi } from './use-foreign-lines';
import type { TLinePartnersApi } from './use-line-partners';

interface IEntryLinesCardProps {
  mode: EJournalEntryInputMode;
  onModeChange: (mode: EJournalEntryInputMode) => void;
  lines: TEntryLinesApi;
  pairs: TEntryPairsApi;
  foreign: TForeignLinesApi;
  partners: TLinePartnersApi;
  dueDates: Pick<TDueDatesApi, 'isFailed' | 'askAgain'>;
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
  foreign,
  partners,
  dueDates,
  lookups,
  currencyCode,
  preview,
  report,
}: IEntryLinesCardProps) => {
  const { t } = useTranslation('journal');
  const catalogs = useLineCatalogs(lookups, currencyCode);
  const dongCatalogs = useLineCatalogs(lookups, ACCOUNTING_CURRENCY);
  const isPairMode = mode === EJournalEntryInputMode.Pair;
  const isForeign = currencyCode !== ACCOUNTING_CURRENCY;
  const { cashFlowNotes } = preview;
  const hasRows = isPairMode
    ? pairs.values.some((pair) => !isBlankEntryPair(pair))
    : lines.values.some((line) => !isBlankEntryLine(line));
  const currency = lookups.currencies.find(({ code }) => code === currencyCode);
  // A line keeps two decimals at most, also of a currency that has three.
  const foreignDigits = Math.min(
    currency?.decimals ?? FOREIGN_AMOUNT_DECIMALS,
    FOREIGN_AMOUNT_DECIMALS,
  );

  const getLockedModeText = (): string | null => {
    if (isForeign) return t('entryForm.mode.foreign');
    return hasRows ? t('entryForm.mode.locked') : null;
  };

  const renderTable = () => {
    if (isPairMode) {
      return (
        <PairModeGrid
          catalogs={catalogs}
          invalidRows={report.invalidRows}
          pairs={pairs}
          partners={partners}
        />
      );
    }
    if (isForeign) {
      return (
        <ForeignLineGrid
          catalogs={catalogs}
          dongCatalogs={dongCatalogs}
          foreign={foreign}
          foreignDigits={foreignDigits}
          invalidRows={report.invalidRows}
          lines={lines}
          partners={partners}
          preview={preview}
        />
      );
    }
    return (
      <LineModeGrid
        catalogs={catalogs}
        contraTexts={preview.contraTexts}
        invalidRows={report.invalidRows}
        lines={lines}
        partners={partners}
      />
    );
  };

  return (
    <EntryCard
      title={t('entryForm.lines.title')}
      aside={
        <InputModeSwitch lockedText={getLockedModeText()} onChange={onModeChange} value={mode} />
      }
    >
      <div className={styles.body}>
        <div className={styles.table}>{renderTable()}</div>
        <div className={styles.after}>
          <Button onClick={isPairMode ? pairs.add : lines.add} size="sm" variant="outline">
            {t('entryForm.lines.add')}
          </Button>
          {isPairMode ? (
            <p className={cn(styles.notes, 'mindra-text-xs-regular')}>
              {t('entryForm.pairs.note')}
            </p>
          ) : null}
          {isForeign && !isPairMode ? (
            <ForeignNotes foreign={foreign} hasCashFlow={cashFlowNotes !== null} />
          ) : null}
          <DueDateNote dueDates={dueDates} />
          {report.lineTexts.length > 0 ? (
            <ul className={cn(styles.problems, 'mindra-text-xs-regular')} role="alert">
              {report.lineTexts.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          ) : null}
          {cashFlowNotes && cashFlowNotes.length > 0 ? (
            <ul className={cn(styles.notes, 'mindra-text-xs-regular')}>
              {cashFlowNotes.map(({ row, accountCode, indicator }) => (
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
