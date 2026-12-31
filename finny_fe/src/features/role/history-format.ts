import {
  composePermissionCode,
  EAuditModule,
  EPermissionAction,
  ERecordHistoryChange,
} from '@finny/shared';

import type { IRecordHistoryChange, TRecordHistoryValue } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IHistoryEntryText } from '@/features/record-history';

/** A cell as the matrix names it, "Tạo, Kết nối hệ thống"; a code no longer known as it is. */
const formatCell = (code: string, t: TFunction<'role'>): string => {
  const module = Object.values(EAuditModule).find((each) => code.startsWith(`${each}.`));
  const action = Object.values(EPermissionAction).find(
    (each) => module && composePermissionCode(module, each) === code,
  );
  if (!module || !action) return code;
  return t('matrix.cell', { action: t(`action.${action}`), module: t(`module.${module}`) });
};

/**
 * A row of the history of a role in words (FIN-01 UC 4.11 step 7): its name, its description, or a
 * cell of its matrix, off or on. An empty value stays empty.
 */
export const formatRoleHistoryEntry = (
  { change, field, before, after, permissionCode }: IRecordHistoryChange,
  t: TFunction<'role'>,
): IHistoryEntryText => {
  const show = (value: TRecordHistoryValue): string => {
    if (typeof value === 'boolean') return t(value ? 'history.on' : 'history.off');
    return value ?? '';
  };
  const isCell = change === ERecordHistoryChange.PermissionChanged;
  return {
    change: isCell ? formatCell(permissionCode ?? '', t) : t(`history.field.${String(field)}`),
    before: show(before),
    after: show(after),
  };
};
