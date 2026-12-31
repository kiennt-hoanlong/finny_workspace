import {
  composePermissionCode,
  EApiErrorCode,
  EPermissionAction,
  hasCell,
  isRefusedOnOwnRole,
  ROLE_SEEDED_DESCRIPTIONS,
} from '@finny/shared';
import { z } from 'zod';

import {
  findStaleRecordText,
  formatVnDate,
  formatVnMomentText,
  getErrorTextKey,
  hasErrorCode,
  isApiError,
} from '@/lib';

import { MATRIX_ACTIONS } from './config';

import type { EAuditModule, ECompanyRole, IRoleCellChange, IRoleMatrixCell } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TCellChanges, TCellKey, TCellRefusal } from './types';

/**
 * Why the server refused a change of the matrix (UC 4.11), in the words the screen has for the same
 * click; `null` for a failure of another kind. No password helps against one of these.
 */
export const composeMatrixRefusalText = (
  error: unknown,
  t: TFunction<['role', 'common']>,
  tCommon: TFunction<'common'>,
): string | null => {
  if (hasErrorCode(error, EApiErrorCode.ViewCellRequired)) return t('matrix.refusal.viewRequired');
  if (hasErrorCode(error, EApiErrorCode.OwnRoleCellForbidden)) return t('matrix.refusal.ownRole');
  // MSG-CHUNG-01 (4.11 kiểm thêm 2): the screen offers no click on such a cell.
  if (hasErrorCode(error, EApiErrorCode.CellHardLocked)) {
    return t('error.forbidden', { ns: 'common' });
  }
  if (hasErrorCode(error, EApiErrorCode.CellNotInCatalogue)) {
    return t(getErrorTextKey(error), { ns: 'common' });
  }
  // MSG-CHUNG-02, 03: the matrix was saved since it was read.
  return findStaleRecordText(error, tCommon);
};

interface IMatrixDraftView {
  cells: ReadonlyMap<TCellKey, IRoleMatrixCell>;
  changes: TCellChanges;
  isHeldByCaller: boolean;
}

const ACCESS_REFUSED = [401, 403];

/** Whether the server refuses to show the data at all: what was read before goes too. */
export const isAccessRefused = (error: unknown): boolean =>
  isApiError(error) && ACCESS_REFUSED.includes(error.status);

const mentionsSchema = z.object({ mentions: z.array(z.string()) });

/** What the sentence of a refusal quotes (`IApiErrorResponse.mentions`). */
export const getErrorMentions = (error: unknown): string[] => {
  if (!isApiError(error)) return [];
  const parsed = mentionsSchema.safeParse(error.body);
  return parsed.success ? parsed.data.mentions : [];
};

/**
 * MSG-CHUNG-02 and 03: who saved the role since the form read it and when, as a key of the `role`
 * namespace with its values; `null` for another failure, or when the log could not name them.
 */
export const findRoleChange = (
  error: unknown,
): {
  key: 'edit.error.changed' | 'edit.error.changedByYou';
  values: Record<string, string>;
} | null => {
  if (hasErrorCode(error, EApiErrorCode.RoleDetailsChangedByYou)) {
    const [role = '', time = ''] = getErrorMentions(error);
    return { key: 'edit.error.changedByYou', values: { role, time: formatVnMomentText(time) } };
  }
  if (!hasErrorCode(error, EApiErrorCode.RoleDetailsChanged)) return null;
  const [role = '', name = '', holds = '', time = ''] = getErrorMentions(error);
  if (!name) return null;
  return {
    key: 'edit.error.changed',
    values: { role, name, holds, time: formatVnMomentText(time) },
  };
};

/**
 * What a role is for, as `formatRoleName` says its name: the description it came with in the
 * language of the app, one an administrator wrote as typed.
 */
export const formatRoleDescription = (
  role: ECompanyRole,
  description: string | null,
  t: TFunction<'role'>,
): string | null =>
  description === ROLE_SEEDED_DESCRIPTIONS[role] ? t(`description.${role}`) : description;

/** A date of the API (`yyyy-MM-dd`) as the sentences write it. */
export const formatRoleDate = (iso: string): string => formatVnDate(new Date(iso));

const LIST_SEPARATOR = ', ';

export const joinNames = (names: readonly string[]): string => names.join(LIST_SEPARATOR);

export const composeCellKey = (module: EAuditModule, action: EPermissionAction): TCellKey =>
  composePermissionCode(module, action);

/** The value of a cell on screen: switched in the draft, else as read. */
export const isCellOn = (
  cells: ReadonlyMap<TCellKey, IRoleMatrixCell>,
  changes: TCellChanges,
  module: EAuditModule,
  action: EPermissionAction,
): boolean => {
  const key = composeCellKey(module, action);
  return changes.get(key)?.isOn ?? cells.get(key)?.isOn ?? false;
};

/** The actions of the row that are on, View aside: what View has to stay on for (QT-30 b). */
const hasOtherActionOn = (
  cells: ReadonlyMap<TCellKey, IRoleMatrixCell>,
  changes: TCellChanges,
  module: EAuditModule,
): boolean =>
  MATRIX_ACTIONS.some(
    (action) =>
      action !== EPermissionAction.View &&
      hasCell(module, action) &&
      isCellOn(cells, changes, module, action),
  );

/**
 * Why a click on a cell changes nothing (UC 4.11, 4a and 4f), `null` when it does. A cell of the
 * caller's own role that was read as on, and is off in the draft alone, goes back on: that gives
 * them nothing more.
 */
export const findCellRefusal = (
  { cells, changes, isHeldByCaller }: IMatrixDraftView,
  module: EAuditModule,
  action: EPermissionAction,
): TCellRefusal | null => {
  if (isCellOn(cells, changes, module, action)) {
    const isNeeded = action === EPermissionAction.View && hasOtherActionOn(cells, changes, module);
    return isNeeded ? 'viewRequired' : null;
  }
  const isReadAsOn = cells.get(composeCellKey(module, action))?.isOn ?? false;
  return isHeldByCaller && !isReadAsOn && isRefusedOnOwnRole(module, action) ? 'ownRole' : null;
};

/** Sets `value` in the draft, dropping the change when it matches what was read. */
const setCell = (
  draft: Map<TCellKey, IRoleCellChange>,
  cells: ReadonlyMap<TCellKey, IRoleMatrixCell>,
  change: IRoleCellChange,
): void => {
  const key = composeCellKey(change.module, change.action);
  if (cells.get(key)?.isOn === change.isOn) draft.delete(key);
  else draft.set(key, change);
};

/**
 * The draft once `sent` is saved: what was switched while the server was answering is not saved, and
 * stays in it.
 */
export const dropSentCells = (
  changes: TCellChanges,
  sent: readonly IRoleCellChange[],
): TCellChanges => {
  const sentKeys = new Set(sent.map(({ module, action }) => composeCellKey(module, action)));
  return new Map([...changes].filter(([key]) => !sentKeys.has(key)));
};

/**
 * The draft after a click on a cell (QT-30 b): another action switched on also switches View
 * on; View stays on while another action of the row is on (4a).
 */
export const toggleCell = (
  cells: ReadonlyMap<TCellKey, IRoleMatrixCell>,
  changes: TCellChanges,
  module: EAuditModule,
  action: EPermissionAction,
): TCellChanges => {
  const { View } = EPermissionAction;
  const next = !isCellOn(cells, changes, module, action);
  if (action === View && !next && hasOtherActionOn(cells, changes, module)) return changes;
  const draft = new Map(changes);
  setCell(draft, cells, { module, action, isOn: next });
  if (next && action !== View) setCell(draft, cells, { module, action: View, isOn: true });
  return draft;
};
