import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ECompanyRole,
  EPermissionAction,
  findHardLock,
  hasCell,
  IMMEDIATE_NOTICE_MODULES,
  IRoleCellChange,
  isRefusedOnOwnRole,
} from '@finny/shared';

/** One save of the matrix of a role (FIN-01 UC 4.11, steps 4 and 5). */
export interface IMatrixSaveCheck {
  role: ECompanyRole;
  /** The codes of the cells on now, e.g. `FIN-13.post`. */
  current: string[];
  changes: IRoleCellChange[];
  /** The caller holds this role at some company (QT-40 e). */
  isRoleHeldByActor: boolean;
}

export type TMatrixSavePlan =
  | {
      isAllowed: true;
      switchedOn: IRoleCellChange[];
      switchedOff: IRoleCellChange[];
      /** The cells switched on that every director is told about at once (QT-40 d). */
      toldAtOnce: IRoleCellChange[];
    }
  | { isAllowed: false; code: EApiErrorCode; cell: IRoleCellChange };

const refuse = (code: EApiErrorCode, cell: IRoleCellChange): TMatrixSavePlan => ({
  isAllowed: false,
  code,
  cell,
});

/** Why one requested change cannot be made, if it cannot (Bảng 4.11d, Bảng 3.1a, QT-40 e). */
const findCellRefusal = (
  check: IMatrixSaveCheck,
  change: IRoleCellChange,
): EApiErrorCode | null => {
  if (!hasCell(change.module, change.action)) {
    return EApiErrorCode.CellNotInCatalogue;
  }
  const lock = findHardLock(check.role, change.module, change.action);
  if (lock !== null && lock.isOn !== change.isOn) {
    return EApiErrorCode.CellHardLocked;
  }
  if (check.isRoleHeldByActor && change.isOn && isRefusedOnOwnRole(change.module, change.action)) {
    return EApiErrorCode.OwnRoleCellForbidden;
  }
  return null;
};

const parseCode = (cellCode: string): IRoleCellChange => {
  const [module, action] = cellCode.split('.') as [EAuditModule, EPermissionAction];
  return { module, action, isOn: true };
};

/**
 * What a save does to the cells of a role: refused as a whole when one change breaks a rule.
 * Switching an action on switches View of its row on; View cannot go off while another action of
 * the row stays on (QT-30 b).
 */
export const planMatrixSave = (check: IMatrixSaveCheck): TMatrixSavePlan => {
  for (const change of check.changes) {
    const code = findCellRefusal(check, change);
    if (code !== null) {
      return refuse(code, change);
    }
  }
  const after = new Set(check.current);
  check.changes.forEach(({ module, action, isOn }) => {
    const cellCode = composePermissionCode(module, action);
    if (isOn) {
      after.add(cellCode);
    } else {
      after.delete(cellCode);
    }
  });
  for (const cellCode of [...after]) {
    const { module, action } = parseCode(cellCode);
    // A cell an earlier release had, or a later one has, is not on the screen: it neither holds
    // View on nor is in the way of switching it off.
    if (!hasCell(module, action)) {
      continue;
    }
    const viewCode = composePermissionCode(module, EPermissionAction.View);
    if (action === EPermissionAction.View || after.has(viewCode)) {
      continue;
    }
    const isViewTurnedOff = check.changes.some(
      (change) => change.module === module && change.action === EPermissionAction.View,
    );
    if (isViewTurnedOff) {
      return refuse(EApiErrorCode.ViewCellRequired, {
        module,
        action: EPermissionAction.View,
        isOn: false,
      });
    }
    after.add(viewCode);
  }
  const before = new Set(check.current);
  const switchedOn = [...after].filter((cellCode) => !before.has(cellCode)).map(parseCode);
  const switchedOff = [...before]
    .filter((cellCode) => !after.has(cellCode))
    .map((cellCode) => ({ ...parseCode(cellCode), isOn: false }));
  return {
    isAllowed: true,
    switchedOn,
    switchedOff,
    toldAtOnce: switchedOn.filter(({ module }) => IMMEDIATE_NOTICE_MODULES.includes(module)),
  };
};
