import { useTranslation } from 'react-i18next';

import {
  Badge,
  DataGrid,
  formatIsoAsVnDate,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { getNumberingRowActions, getNumberingRowKey, getPatternWordKeys } from '../numbering-view';
import { NumberingRowActions } from './numbering-row-actions';
import styles from './numbering-rule.module.css';

import type { INumberingRow } from '@finny/shared';

import type { TNumberingDialog } from '../types';

interface INumberingRuleTableProps {
  rows: INumberingRow[];
  selectedKey: string | null;
  canUpdate: boolean;
  canDelete: boolean;
  onAction: (dialog: TNumberingDialog) => void;
}

const COLUMNS = [
  'type',
  'prefix',
  'pattern',
  'seqLength',
  'resetCycle',
  'startNumber',
  'effectiveFrom',
  'sample',
  'status',
] as const;

const NUMBER_COLUMNS: ReadonlySet<string> = new Set(['seqLength', 'startNumber']);

/** QT-93 a: the row selected after a write is brought into view. */
const scrollIntoView = (row: HTMLTableRowElement | null): void => {
  row?.scrollIntoView({ block: 'nearest' });
};

/**
 * 4.17 bước 1 (Figma 681:60726 in the 9 columns of the spec, issue #53): one line per rule, the
 * rule in force or next on top of its type, the journal entry numbers last. The buttons sit on the
 * top rule of a type only.
 */
export const NumberingRuleTable = ({
  rows,
  selectedKey,
  canUpdate,
  canDelete,
  onAction,
}: INumberingRuleTableProps) => {
  const { t } = useTranslation('numberingRule');
  const describePattern = (pattern: string): string => {
    const words =
      getPatternWordKeys(pattern)
        ?.map((key) => t(key))
        .join(', ') ?? pattern;
    return words.charAt(0).toLocaleUpperCase() + words.slice(1);
  };

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          {COLUMNS.map((column) => (
            <GridHeaderCell key={column} type={NUMBER_COLUMNS.has(column) ? 'number' : 'text'}>
              {t(`column.${column}`)}
            </GridHeaderCell>
          ))}
          <GridHeaderCell aria-label={t('column.actions')} />
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.flatMap((row) => {
          const key = getNumberingRowKey(row);
          const name = row.voucherType?.name ?? t('journalRow');
          const actions = getNumberingRowActions(row, { canUpdate, canDelete });
          return row.rules.map((rule, index) => (
            <GridRow
              key={rule.id ?? key}
              ref={index === 0 && key === selectedKey ? scrollIntoView : undefined}
              isSelected={key === selectedKey}
            >
              <GridCell>{name}</GridCell>
              <GridCell>{rule.prefix}</GridCell>
              <GridCell className={styles.patternCell}>{describePattern(rule.pattern)}</GridCell>
              <GridCell type="number">{rule.seqLength}</GridCell>
              <GridCell>{t(`cycle.${rule.resetCycle}`)}</GridCell>
              <GridCell type="number">{rule.startNumber}</GridCell>
              <GridCell>
                {rule.effectiveFrom ? formatIsoAsVnDate(rule.effectiveFrom) : null}
              </GridCell>
              <GridCell>{rule.sampleNumber}</GridCell>
              <GridCell type="status">
                <Badge variant="outline">{t(`choice.${rule.choiceStatus}`)}</Badge>
              </GridCell>
              <GridCell>
                <NumberingRowActions
                  actions={index === 0 ? actions : null}
                  isLocked={rule.isLocked}
                  name={name}
                  onChange={() => onAction({ kind: 'changeFromDate', row })}
                  onSetup={() => onAction({ kind: 'setup', row })}
                  onDelete={() => {
                    if (actions.deletable)
                      onAction({ kind: 'delete', row, rule: actions.deletable });
                  }}
                />
              </GridCell>
            </GridRow>
          ));
        })}
      </GridBody>
    </DataGrid>
  );
};
