import {
  composePermissionCode,
  EApiErrorCode,
  ECompanyRole,
  EPermissionAction,
  hasCell,
  ROLE_SEEDED_DESCRIPTIONS,
} from '@finny/shared';
import { z } from 'zod';

import { formatVnDate, formatVnMomentText, hasErrorCode, isApiError } from '@/lib';

import { MATRIX_ACTIONS } from './config';

import type { EAuditModule, IRoleCellChange, IRoleMatrixCell, IRoleOption } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TCellChanges, TCellKey } from './types';

/**
 * Refusals the design has no sentence for yet (plan.md, "Chờ design"): the dialog says nothing
 * of them, as the owner decided.
 */
const REFUSALS_WITHOUT_DESIGN: EApiErrorCode[] = [
  EApiErrorCode.RoleAlreadyAssigned,
  EApiErrorCode.RolePairForbidden,
  EApiErrorCode.AdministratorExtraRoleForbidden,
  EApiErrorCode.AdministratorExtraRoleNeedsDualRoles,
  EApiErrorCode.DualRoleConfirmationRequired,
  EApiErrorCode.RoleSelfAssignment,
  EApiErrorCode.CeoRoleNotAssignable,
  EApiErrorCode.LastHolder,
  EApiErrorCode.RoleHolderIsChiefAccountant,
  EApiErrorCode.DepartmentHeadConfirmationRequired,
  EApiErrorCode.RoleNotAssigned,
  EApiErrorCode.RoleChanged,
  EApiErrorCode.ViewCellRequired,
  EApiErrorCode.CellHardLocked,
  EApiErrorCode.OwnRoleCellForbidden,
  EApiErrorCode.CellNotInCatalogue,
];

/** Whether the screen has words for `error`: its own, the password's, or the common ones. */
export const hasErrorText = (error: unknown): boolean =>
  error !== null && !hasErrorCode(error, ...REFUSALS_WITHOUT_DESIGN);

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

const ACCOUNTING_ROLES: readonly ECompanyRole[] = [
  ECompanyRole.Accountant,
  ECompanyRole.ChiefAccountant,
];

/**
 * The roles of a dual-role question (3d): the accounting roles it names, and Cashier. `null` for
 * the administrator's question (3g), which has no design yet.
 */
export const findDualRolePair = (
  error: unknown,
  options: IRoleOption[],
  sayRole: (role: ECompanyRole) => string,
): { accounting: string; cashier: string } | null => {
  if (!hasErrorCode(error, EApiErrorCode.DualRoleConfirmationRequired)) return null;
  const mentions = getErrorMentions(error);
  const accounting = mentions.flatMap((name) =>
    options.flatMap((option) =>
      option.name === name && ACCOUNTING_ROLES.includes(option.role) ? [option.role] : [],
    ),
  );
  const isAccountingPair = mentions.length > 0 && accounting.length === mentions.length;
  if (!isAccountingPair || !options.some(({ role }) => role === ECompanyRole.Cashier)) return null;
  return {
    accounting: joinNames(accounting.map(sayRole)),
    cashier: sayRole(ECompanyRole.Cashier),
  };
};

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
  const isOn = (each: EPermissionAction) => isCellOn(cells, changes, module, each);
  const next = !isOn(action);
  const hasOtherOn = MATRIX_ACTIONS.some(
    (each) => each !== View && hasCell(module, each) && isOn(each),
  );
  if (action === View && !next && hasOtherOn) return changes;
  const draft = new Map(changes);
  setCell(draft, cells, { module, action, isOn: next });
  if (next && action !== View) setCell(draft, cells, { module, action: View, isOn: true });
  return draft;
};
