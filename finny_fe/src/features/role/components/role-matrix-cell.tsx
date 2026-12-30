import { useId } from 'react';

import { hasCell } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Checkbox, cn, GridCell, LockIcon, Tooltip } from '@mindra-ui';

import styles from './role-matrix.module.css';

import type { EAuditModule, EPermissionAction, IRoleMatrixCell } from '@finny/shared';

interface IRoleMatrixCellProps {
  module: EAuditModule;
  action: EPermissionAction;
  /** As read; missing where the row has no such cell. */
  cell: IRoleMatrixCell | undefined;
  /** As on screen, with what is switched and not saved. */
  isOn: boolean;
  isChanged: boolean;
  canEdit: boolean;
  onToggle: () => void;
}

/**
 * One cell of the matrix (FIN-01 UC 4.11 step 3). Hovered anywhere, or reached by the keyboard, it
 * says what it lets a role do in its row, as one column means something else in each. A hard lock
 * says that it is always on or off, and why (4b to 4e, 4g).
 */
export const RoleMatrixCell = ({
  module,
  action,
  cell,
  isOn,
  isChanged,
  canEdit,
  onToggle,
}: IRoleMatrixCellProps) => {
  const { t } = useTranslation('role');
  const meaningId = useId();
  const reasonId = useId();
  if (!hasCell(module, action)) {
    return (
      <GridCell className={cn(styles.matrixCell, styles.absent)}>
        <Tooltip isWrapped content={t('matrix.absent')}>
          <span className={styles.cellBox} />
        </Tooltip>
      </GridCell>
    );
  }
  const lock = cell?.hardLock ?? null;
  const reason = lock ? t(`matrix.hardLock.${lock}`) : null;

  return (
    <GridCell className={cn(styles.matrixCell, isChanged && styles.changed)}>
      <Tooltip
        isWrapped
        content={
          <>
            {reason ? (
              <span className={styles.reason} id={reasonId}>
                {reason}
              </span>
            ) : null}
            <span id={meaningId}>{t(`matrix.meaning.${module}.${action}`)}</span>
          </>
        }
      >
        <span className={styles.cellBox}>
          <Checkbox
            aria-describedby={meaningId}
            checked={isOn}
            disabled={!canEdit || lock !== null}
            onChange={onToggle}
            aria-label={t('matrix.cell', {
              action: t(`action.${action}`),
              module: t(`module.${module}`),
            })}
          />
          {reason ? (
            <button aria-describedby={reasonId} className={styles.lock} type="button">
              <LockIcon size={12} />
              {t(isOn ? 'matrix.lockedOn' : 'matrix.lockedOff')}
            </button>
          ) : null}
        </span>
      </Tooltip>
    </GridCell>
  );
};
