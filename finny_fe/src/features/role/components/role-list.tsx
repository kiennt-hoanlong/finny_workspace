import { useId } from 'react';

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { useRoleNames } from '@/lib';
import { Card, cn } from '@mindra-ui';

import { formatRoleDescription } from '../format';
import styles from './role-matrix.module.css';

import type { ECompanyRole, IRoleSummary } from '@finny/shared';

interface IRoleListProps {
  roles: IRoleSummary[];
  selected: ECompanyRole;
  /** The working company: the holders are counted there, and the review is filtered on it. */
  companyId: string | undefined;
  onSelect: (role: ECompanyRole) => void;
}

/** The review of the role's holders at the working company (UC 4.11, step 1; UC 4.12, step 2). */
const composeReviewLink = (role: ECompanyRole, companyId: string | undefined): string => {
  const query = new URLSearchParams({ role });
  if (companyId) query.set('companyId', companyId);
  return `${APP_PATHS.accessReview}?${query.toString()}`;
};

/**
 * The nine roles (FIN-01 UC 4.11, step 1; Figma 736:299744): name, description and the number
 * of active holders at the working company, a link to the access review filtered on the role.
 */
export const RoleList = ({ roles, selected, companyId, onSelect }: IRoleListProps) => {
  const { t } = useTranslation('role');
  const { nameOf } = useRoleNames();
  const titleId = useId();

  return (
    <Card className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')} id={titleId}>
          {t('matrix.roles')}
        </h2>
      </div>
      <nav aria-labelledby={titleId}>
        <ul className={styles.roles}>
          {roles.map(({ role, name, description, holderCount }) => (
            <li key={role} className={cn(styles.role, role === selected && styles.roleSelected)}>
              <button
                aria-current={role === selected ? 'true' : undefined}
                aria-describedby={`${titleId}-${role}`}
                aria-label={nameOf(role, name)}
                className={styles.roleButton}
                onClick={() => onSelect(role)}
                type="button"
              >
                <span className="mindra-text-sm-medium">{nameOf(role, name)}</span>
                <span
                  className={cn(styles.muted, 'mindra-text-xs-regular')}
                  id={`${titleId}-${role}`}
                >
                  {formatRoleDescription(role, description, t)}
                </span>
              </button>
              <Link
                className={cn(styles.holders, 'mindra-text-sm-regular')}
                to={composeReviewLink(role, companyId)}
              >
                {t('matrix.holders', { count: holderCount })}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </Card>
  );
};
