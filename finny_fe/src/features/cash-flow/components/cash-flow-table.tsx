import { useTranslation } from 'react-i18next';

import {
  DataGrid,
  GridBody,
  GridCheckboxHeaderCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { CashFlowRow } from './cash-flow-row';
import styles from './cash-flow.module.css';

import type { ICashFlowLineView } from '@finny/shared';

import type { useRowSelection } from '@mindra-ui';

export type TCashFlowSelection = ReturnType<typeof useRowSelection>;

interface ICashFlowTableProps {
  lines: ICashFlowLineView[];
  /** Set for a user who may post: the ticks, and "Sửa chỉ tiêu" in the last column (3b). */
  selection?: TCashFlowSelection;
  onEdit: (lineId: string) => void;
}

/**
 * The table of the card "Dòng tiền kỳ …" (Figma 1709:199488). The last column has no heading in the
 * design: screen readers still name it (chốt 6b L1).
 */
export const CashFlowTable = ({ lines, selection, onEdit }: ICashFlowTableProps) => {
  const { t } = useTranslation('cashFlow');

  return (
    <DataGrid aria-label={t('table.label')}>
      <GridHead>
        <GridRow>
          {selection ? (
            <GridCheckboxHeaderCell
              checked={selection.allState === 'all'}
              indeterminate={selection.allState === 'some'}
              label={t('table.selectAll')}
              onChange={selection.toggleAll}
            />
          ) : null}
          <GridHeaderCell className={styles.nowrap}>{t('table.postingDate')}</GridHeaderCell>
          <GridHeaderCell className={styles.nowrap}>{t('table.entryNumber')}</GridHeaderCell>
          <GridHeaderCell>{t('table.description')}</GridHeaderCell>
          <GridHeaderCell className={styles.nowrap}>{t('table.cashAccount')}</GridHeaderCell>
          <GridHeaderCell className={styles.nowrap}>{t('table.contraAccount')}</GridHeaderCell>
          <GridHeaderCell className={styles.nowrap} type="number">
            {t('table.in')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.nowrap} type="number">
            {t('table.out')}
          </GridHeaderCell>
          <GridHeaderCell>{t('table.indicator')}</GridHeaderCell>
          <GridHeaderCell className={styles.nowrap}>{t('table.source')}</GridHeaderCell>
          {selection ? (
            <GridHeaderCell>
              <span className={styles.srOnly}>{t('table.actions')}</span>
            </GridHeaderCell>
          ) : null}
        </GridRow>
      </GridHead>
      <GridBody>
        {lines.map((line) => (
          <CashFlowRow
            key={line.id}
            line={line}
            edit={
              selection
                ? {
                    isSelected: selection.isSelected(line.id),
                    onToggle: () => selection.toggle(line.id),
                    onOpen: () => onEdit(line.id),
                  }
                : undefined
            }
          />
        ))}
      </GridBody>
    </DataGrid>
  );
};
