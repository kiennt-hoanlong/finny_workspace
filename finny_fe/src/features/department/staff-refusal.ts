import { EApiErrorCode, EDepartmentStaffIssue } from '@finny/shared';
import { z } from 'zod';

import { hasErrorCode } from '@/lib';

import { departmentStaffIssueSchema } from './schemas';

import type { TFunction } from 'i18next';

/**
 * 5c, word for word: who is still in the department that was to stop, a sentence each, the
 * employees first. Empty for any other failure.
 */
export const describeStaffLeft = (error: unknown, t: TFunction<'department'>): string[] => {
  if (!hasErrorCode(error, EApiErrorCode.DepartmentHasStaff)) return [];
  const name = error.mentions[0] ?? '';
  const issues = z.array(departmentStaffIssueSchema).safeParse(error.details).data ?? [];
  return issues.map((issue) =>
    issue.code === EDepartmentStaffIssue.ActiveEmployees
      ? t('refusal.activeEmployees', { name, count: issue.count })
      : t('refusal.hasHead', { name }),
  );
};
