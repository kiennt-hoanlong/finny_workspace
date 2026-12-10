import { useId, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';
import { Callout, cn } from '@mindra-ui';

import { useCompanyRolesQuery } from '../hooks';
import { AssignRolesDialog } from './assign-roles-dialog';
import { CompanyRolesCard } from './company-roles-card';
import styles from './company-roles.module.css';
import { RemoveRoleDialog } from './remove-role-dialog';

import type { IAssignedRole, ICompanyRoles, IUserDetail } from '@finny/shared';

import type { IRoleNotice } from '../types';

interface ICompanyRolesSectionProps {
  user: IUserDetail;
  /** Says on the page what a change of roles did. */
  onNotice: (notice: IRoleNotice) => void;
}

interface IRemoval {
  block: ICompanyRoles;
  assigned: IAssignedRole;
}

/**
 * "Vai trò theo pháp nhân" on the account page (FIN-01 UC 4.9, 4.10): one card per company the
 * caller may view, and the dialogs that assign and remove roles there.
 */
export const CompanyRolesSection = ({ user, onNotice }: ICompanyRolesSectionProps) => {
  const { t } = useTranslation('role');
  const titleId = useId();
  const { data: blocks, error } = useCompanyRolesQuery(user.id);
  const [assigning, setAssigning] = useState<ICompanyRoles | null>(null);
  const [removal, setRemoval] = useState<IRemoval | null>(null);

  return (
    <section aria-labelledby={titleId} className={styles.section}>
      <h2 className={cn(styles.title, 'mindra-text-base-semibold')} id={titleId}>
        {t('companyRoles.title')}
      </h2>
      {error ? (
        <Callout title={t(getErrorTextKey(error), { ns: 'common' })} tone="destructive" />
      ) : null}
      {blocks?.length === 0 ? (
        <p className={cn(styles.muted, 'mindra-text-sm-regular')}>{t('companyRoles.empty')}</p>
      ) : null}
      {blocks?.map((block) => (
        <CompanyRolesCard
          key={block.companyId}
          block={block}
          onAssign={() => setAssigning(block)}
          onRemove={(assigned) => setRemoval({ block, assigned })}
        />
      ))}
      {assigning ? (
        <AssignRolesDialog
          block={assigning}
          onClose={() => setAssigning(null)}
          onNotice={onNotice}
          user={user}
        />
      ) : null}
      {removal ? (
        <RemoveRoleDialog
          {...removal}
          onClose={() => setRemoval(null)}
          onNotice={onNotice}
          user={user}
        />
      ) : null}
    </section>
  );
};
