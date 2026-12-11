import { useTranslation } from 'react-i18next';

import { DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { PartnerCodeChangeStepResult } from './partner-code-change-step-result';
import styles from './partner-code-change-steps-card.module.css';

import type { IPartnerCodeChangeStepRow } from '../code-change-format';

interface IPartnerCodeChangeStepTableProps {
  rows: IPartnerCodeChangeStepRow[];
  /** A desktop: every column. A tablet leaves out "Thời điểm" and "Ghi chú". */
  isWide: boolean;
}

/** The steps of design 4.10 as a grid, from a tablet up (Figma 383:23986). */
export const PartnerCodeChangeStepTable = ({ rows, isWide }: IPartnerCodeChangeStepTableProps) => {
  const { t } = useTranslation('partner');

  return (
    <DataGrid className={styles.grid}>
      <GridHead>
        <GridRow>
          <GridHeaderCell className={styles.step}>
            {t('codeChange.steps.column.step')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.actor}>
            {t('codeChange.steps.column.actor')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.result}>
            {t('codeChange.steps.column.result')}
          </GridHeaderCell>
          {isWide ? (
            <>
              <GridHeaderCell className={styles.time}>
                {t('codeChange.steps.column.time')}
              </GridHeaderCell>
              <GridHeaderCell>{t('codeChange.steps.column.note')}</GridHeaderCell>
            </>
          ) : null}
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((row) => (
          <GridRow key={row.role}>
            <GridCell>{row.name}</GridCell>
            <GridCell title={row.actor}>{row.actor}</GridCell>
            <GridCell type="status">
              <PartnerCodeChangeStepResult status={row.status} />
            </GridCell>
            {isWide ? (
              <>
                <GridCell>{row.time}</GridCell>
                <GridCell className={styles.note}>{row.note}</GridCell>
              </>
            ) : null}
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
