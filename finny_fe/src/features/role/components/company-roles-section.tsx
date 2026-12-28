import { useEffect, useId, useRef, useState } from 'react';

import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

import { getErrorTextKey } from '@/lib';
import { Callout, cn } from '@mindra-ui';

import { COMPANY_ROLES_HASH } from '../config';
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
 * caller may view, and the dialogs that assign and remove roles there. An address that points here
 * brings the block into view once its cards are in (UC 4.4, step 6 of "add").
 */
export const CompanyRolesSection = ({ user, onNotice }: ICompanyRolesSectionProps) => {
  const { t } = useTranslation('role');
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const isPointedAt = useLocation().hash === COMPANY_ROLES_HASH;
  const { data: blocks, error } = useCompanyRolesQuery(user.id);
  const [assigning, setAssigning] = useState<ICompanyRoles | null>(null);
  const [removal, setRemoval] = useState<IRemoval | null>(null);
  const isLoaded = blocks !== undefined;

  useEffect(() => {
    if (!isPointedAt || !isLoaded) return;
    titleRef.current?.focus({ preventScroll: true });
    titleRef.current?.scrollIntoView?.({ block: 'start' });
  }, [isPointedAt, isLoaded]);

  return (
    <section aria-labelledby={titleId} className={styles.section}>
      <h2
        ref={titleRef}
        className={cn(styles.title, 'mindra-text-base-semibold')}
        id={titleId}
        tabIndex={-1}
      >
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
