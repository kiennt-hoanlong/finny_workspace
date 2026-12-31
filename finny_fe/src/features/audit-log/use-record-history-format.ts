import { EAuditObjectType } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatCompanyHistoryEntry } from '@/features/company';
import { formatDepartmentHistoryEntry } from '@/features/department';
import { formatEmployeeHistoryEntry } from '@/features/employee';
import { formatRoleHistoryEntry } from '@/features/role';
import { formatUserHistoryEntry } from '@/features/user';
import { useRoleNames } from '@/lib';

import type { TRecordHistoryValue } from '@finny/shared';

import type { TFormatHistoryChange } from '@/features/record-history';

const CHANGE_ACTIONS: Readonly<Record<string, string>> = { CREATED: 'CREATE', UPDATED: 'UPDATE' };

/**
 * How the history opened from a line words a change (FIN-21 UC-02 step 6): as the page of the
 * record does, for the kinds that have a history there. Any other kind is told by the action of
 * the change; its values show in the comparison of the milestone.
 */
export const useRecordHistoryFormat = (objectType: string): TFormatHistoryChange => {
  const { t } = useTranslation('common');
  const { t: tUser } = useTranslation('user');
  const { t: tCompany } = useTranslation('company');
  const { t: tDepartment } = useTranslation('department');
  const { t: tEmployee } = useTranslation('employee');
  const { t: tRole } = useTranslation('role');
  const { inText } = useRoleNames();

  const show = (value: TRecordHistoryValue): string => {
    if (typeof value === 'boolean') return t(value ? 'history.yes' : 'history.no');
    return value ?? '';
  };

  return (change) => {
    switch (objectType) {
      case EAuditObjectType.User:
        return formatUserHistoryEntry(change, tUser, inText);
      case EAuditObjectType.Company:
        return formatCompanyHistoryEntry(change, tCompany);
      case EAuditObjectType.Department:
        return formatDepartmentHistoryEntry(change, tDepartment);
      case EAuditObjectType.Employee:
        return formatEmployeeHistoryEntry(change, tEmployee);
      case EAuditObjectType.Role:
        return formatRoleHistoryEntry(change, tRole);
      default:
        return {
          change: t(`history.action.${CHANGE_ACTIONS[change.change] ?? 'UPDATE'}`),
          before: show(change.before),
          after: show(change.after),
        };
    }
  };
};
