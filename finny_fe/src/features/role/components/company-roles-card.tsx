import { useId } from 'react';

import { EAssignBlock, ECompanyRole } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useRoleNames } from '@/lib';
import {
  Button,
  Callout,
  Card,
  cn,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { formatRoleDate, joinNames } from '../format';
import styles from './company-roles.module.css';

import type { IAssignedRole, ICompanyRoles } from '@finny/shared';

interface ICompanyRolesCardProps {
  block: ICompanyRoles;
  onAssign: () => void;
  onRemove: (role: IAssignedRole) => void;
}

/**
 * The roles a user holds at one company (FIN-01 UC 4.9, step 1; Figma 739:104622): who assigned
 * each and when, its note (4.10 and the departments a manager heads), "Gỡ" where the backend
 * allows it, and "Gán vai trò", or the grey sentences of 3e on the user's own page.
 */
export const CompanyRolesCard = ({ block, onAssign, onRemove }: ICompanyRolesCardProps) => {
  const { t } = useTranslation('role');
  const { nameOf } = useRoleNames();
  const titleId = useId();
  const hasReportViewer = block.roles.some(({ role }) => role === ECompanyRole.ReportViewer);

  const getNote = ({ role, headOfDepartmentNames }: IAssignedRole): string | null => {
    if (role === ECompanyRole.ReportViewer) return t('companyRoles.reportViewerNote');
    if (headOfDepartmentNames.length === 0) return null;
    return t('companyRoles.headNote', { departments: joinNames(headOfDepartmentNames) });
  };

  const renderAssign = () => {
    if (block.assignBlock === EAssignBlock.Self) {
      // Only an administrator could assign roles here: both sentences are for them (3e).
      return (
        <div className={cn(styles.muted, 'mindra-text-xs-regular')}>
          <p className={styles.sentence}>{t('companyRoles.selfAssign')}</p>
          <p className={styles.sentence}>{t('companyRoles.administratorExtras')}</p>
        </div>
      );
    }
    if (block.assignBlock !== null) return null;
    return (
      <Button onClick={onAssign} variant="outline">
        {t('companyRoles.assign')}
      </Button>
    );
  };

  const renderRow = (assigned: IAssignedRole) => (
    <GridRow key={assigned.role}>
      <GridCell>{nameOf(assigned.role, assigned.name)}</GridCell>
      <GridCell className={styles.wide}>{getNote(assigned)}</GridCell>
      <GridCell className={styles.wide}>{assigned.assignedByName}</GridCell>
      <GridCell className={styles.wide}>{formatRoleDate(assigned.assignedAt)}</GridCell>
      <GridCell>
        {assigned.canRemove ? (
          <Button
            className={styles.remove}
            onClick={() => onRemove(assigned)}
            size="sm"
            variant="link"
            aria-label={t('companyRoles.removeLabel', {
              role: nameOf(assigned.role, assigned.name),
            })}
          >
            {t('companyRoles.remove')}
          </Button>
        ) : null}
      </GridCell>
    </GridRow>
  );

  return (
    <Card aria-labelledby={titleId} className={styles.card} role="article">
      <div className={styles.cardHeader}>
        <h3 className={cn(styles.cardTitle, 'mindra-text-base-semibold')} id={titleId}>
          {t('companyRoles.company', { code: block.companyCode, name: block.companyName })}
        </h3>
        {block.isDualRoleAllowed ? (
          <p className={cn(styles.muted, 'mindra-text-xs-regular')}>
            {t('companyRoles.dualRoleMark')}
          </p>
        ) : null}
        {renderAssign()}
      </div>
      {block.roles.length > 0 ? (
        <div className={styles.tableScroll}>
          <DataGrid>
            <GridHead>
              <GridRow>
                <GridHeaderCell>{t('companyRoles.column.role')}</GridHeaderCell>
                <GridHeaderCell className={styles.wide}>
                  {t('companyRoles.column.note')}
                </GridHeaderCell>
                <GridHeaderCell className={styles.wide}>
                  {t('companyRoles.column.assignedBy')}
                </GridHeaderCell>
                <GridHeaderCell className={styles.wide}>
                  {t('companyRoles.column.assignedAt')}
                </GridHeaderCell>
                <GridHeaderCell>{t('companyRoles.column.actions')}</GridHeaderCell>
              </GridRow>
            </GridHead>
            <GridBody>{block.roles.map(renderRow)}</GridBody>
          </DataGrid>
        </div>
      ) : null}
      {hasReportViewer ? (
        <Callout className={styles.note} title={t('companyRoles.reportViewerTitle')} tone="info">
          {t('companyRoles.reportViewerText')}
        </Callout>
      ) : null}
    </Card>
  );
};
