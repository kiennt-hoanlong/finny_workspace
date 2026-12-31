import { useMemo } from 'react';

import { useTranslation } from 'react-i18next';

import { APP_PATHS } from '@/constants';
import { useSessionQuery } from '@/features/auth';

import type { IRefusalLink } from '@/features/auth';

/**
 * What "Nhật ký" says to a user who opened it without the View cell of FIN-21 (UC-02 E1): the
 * sentence that names the company or, for an administrator, the sentence of their role with a
 * way to the users page under it.
 */
export const useAuditLogRefusal = (): { title: string; link: IRefusalLink | undefined } => {
  const { t } = useTranslation(['auditLog', 'account']);
  const session = useSessionQuery().data;
  const isAdministrator = session?.isAdministrator === true;
  const toUsers = t('auditLog:error.toUsers');
  const link = useMemo(
    () => (isAdministrator ? { to: APP_PATHS.users, label: toUsers } : undefined),
    [isAdministrator, toUsers],
  );

  return {
    title: isAdministrator
      ? t('account:error.administrator')
      : t('auditLog:error.noView', { company: session?.activeCompany?.name ?? '' }),
    link,
  };
};
