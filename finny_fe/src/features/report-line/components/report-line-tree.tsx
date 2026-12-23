import { useState } from 'react';

import { EReportTemplate } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  Badge,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  GridTreeCell,
} from '@mindra-ui';

import { useReportLinePageParams } from '../hooks';
import { getReportLineRows } from '../report-line-view';
import styles from './report-line.module.css';

import type { IReportLine } from '@finny/shared';
import type { KeyboardEvent } from 'react';

interface IReportLineTreeProps {
  lines: IReportLine[];
  selectedId: string | undefined;
  onSelect: (line: IReportLine) => void;
}

const SELECT_KEYS = new Set(['Enter', ' ']);

/** A line opened by a link is brought into view. */
const scrollIntoView = (row: HTMLTableRowElement | null): void => {
  row?.scrollIntoView({ block: 'nearest' });
};

/**
 * The lines of a statement (4.5 bước 2; Figma 383:895): B01 as a tree, B02 and B03 as a list. A
 * press on a row opens the accounts under it; the lines themselves are read only (QT-24).
 */
export const ReportLineTree = ({ lines, selectedId, onSelect }: IReportLineTreeProps) => {
  const { t } = useTranslation('reportLine');
  const [{ q, filter, template }] = useReportLinePageParams();
  const [closedIds, setClosedIds] = useState<ReadonlySet<string>>(new Set());
  const rows = getReportLineRows(lines, { search: q, filter, closedIds });

  const toggle = (id: string): void =>
    setClosedIds((previous) => {
      const next = new Set(previous);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const handleKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, line: IReportLine): void => {
    if (event.target !== event.currentTarget || !SELECT_KEYS.has(event.key)) return;
    event.preventDefault();
    onSelect(line);
  };

  if (rows.length === 0) {
    return <p className={styles.empty}>{t('empty.filtered')}</p>;
  }
  return (
    <div className={styles.treeScroll}>
      <DataGrid>
        <GridHead>
          <GridRow>
            <GridHeaderCell>{t('column.code')}</GridHeaderCell>
            <GridHeaderCell>{t('column.name')}</GridHeaderCell>
            <GridHeaderCell>{t('column.isTotal')}</GridHeaderCell>
            <GridHeaderCell>{t('column.formula')}</GridHeaderCell>
            <GridHeaderCell>{t('column.isNegative')}</GridHeaderCell>
            <GridHeaderCell type="number">{t('column.accountCount')}</GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {rows.map(({ line, depth, kind }) => (
            <GridRow
              key={line.id}
              ref={line.id === selectedId ? scrollIntoView : undefined}
              className={styles.row}
              isSelected={line.id === selectedId}
              onClick={() => onSelect(line)}
              onKeyDown={(event) => handleKeyDown(event, line)}
              tabIndex={0}
            >
              <GridCell>{line.code}</GridCell>
              {template === EReportTemplate.B01 ? (
                <GridTreeCell
                  kind={kind}
                  level={depth}
                  onToggle={() => toggle(line.id)}
                  toggleLabel={line.name}
                >
                  {line.name}
                </GridTreeCell>
              ) : (
                <GridCell>
                  <span className={styles.wrapped}>{line.name}</span>
                </GridCell>
              )}
              <GridCell type="status">
                {line.isTotal ? <Badge variant="secondary">{t('badge.total')}</Badge> : null}
              </GridCell>
              <GridCell>
                <span className={styles.wrapped}>{line.formula}</span>
              </GridCell>
              <GridCell type="status">
                {line.isNegative ? <Badge variant="outline">{t('badge.negative')}</Badge> : null}
              </GridCell>
              <GridCell type="number">{line.accountCount}</GridCell>
            </GridRow>
          ))}
        </GridBody>
      </DataGrid>
    </div>
  );
};
