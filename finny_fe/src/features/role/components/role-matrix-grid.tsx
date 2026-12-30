import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { useRoleNames } from '@/lib';
import {
  Callout,
  Card,
  cn,
  DataGrid,
  GridBody,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { MATRIX_ACTIONS, MATRIX_MODULES } from '../config';
import { composeCellKey, formatRoleDescription, isCellOn } from '../format';
import { RoleMatrixCell } from './role-matrix-cell';
import styles from './role-matrix.module.css';

import type { EAuditModule, EPermissionAction, IRoleMatrixCell, IRoleSummary } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TCellChanges, TCellKey, TCellRefusal } from '../types';

interface IRoleMatrixGridProps {
  summary: IRoleSummary;
  cells: ReadonlyMap<TCellKey, IRoleMatrixCell>;
  changes: TCellChanges;
  canEdit: boolean;
  onToggle: (module: EAuditModule, action: EPermissionAction) => void;
  /** Why the last click changed nothing (4a, 4f). */
  refusal: TCellRefusal | null;
  /** What may be done with the role itself, at the end of the header. */
  actions?: ReactNode;
}

/**
 * The matrix of one role (FIN-01 UC 4.11, steps 2 to 4; Figma 736:299744, 739:107154): a row per
 * module, named by its code, a column per action. A cell the row has not is grey (Bảng 4.11d); a
 * cell switched and not saved is shaded.
 */
export const RoleMatrixGrid = ({
  summary,
  cells,
  changes,
  canEdit,
  onToggle,
  refusal,
  actions,
}: IRoleMatrixGridProps) => {
  const { t } = useTranslation('role');
  const { nameOf } = useRoleNames();
  const titleId = useId();
  const description = formatRoleDescription(summary.role, summary.description, t);
  const header =
    description === null
      ? t('matrix.holdersOnly', { count: summary.holderCount })
      : t('matrix.summary', { description, count: summary.holderCount });

  return (
    <Card className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')} id={titleId}>
          {nameOf(summary.role, summary.name)}
        </h2>
        <p className={cn(styles.muted, 'mindra-text-xs-regular')}>
          {changes.size > 0 ? t('matrix.editing', { summary: header }) : header}
        </p>
        {actions}
      </div>
      <div className={styles.tableScroll}>
        <DataGrid aria-labelledby={titleId}>
          <GridHead>
            <GridRow>
              <GridHeaderCell>{t('matrix.module')}</GridHeaderCell>
              {MATRIX_ACTIONS.map((action) => (
                <GridHeaderCell key={action}>{t(`action.${action}`)}</GridHeaderCell>
              ))}
            </GridRow>
          </GridHead>
          <GridBody>
            {MATRIX_MODULES.map((module) => (
              <GridRow key={module}>
                <GridHeaderCell className={styles.moduleCell} scope="row">
                  {t('matrix.row', { code: module, name: t(`module.${module}`) })}
                </GridHeaderCell>
                {MATRIX_ACTIONS.map((action) => {
                  const key = composeCellKey(module, action);
                  return (
                    <RoleMatrixCell
                      key={key}
                      action={action}
                      canEdit={canEdit}
                      cell={cells.get(key)}
                      isChanged={changes.has(key)}
                      isOn={isCellOn(cells, changes, module, action)}
                      module={module}
                      onToggle={() => onToggle(module, action)}
                    />
                  );
                })}
              </GridRow>
            ))}
          </GridBody>
        </DataGrid>
      </div>
      {refusal ? (
        <Callout
          className={styles.refusal}
          title={t(`matrix.refusal.${refusal}`)}
          tone="destructive"
        />
      ) : null}
      <p className={cn(styles.legend, 'mindra-text-xs-regular')}>{t('matrix.legend')}</p>
    </Card>
  );
};
