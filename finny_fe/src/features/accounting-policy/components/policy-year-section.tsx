import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { isApiError } from '@/lib';
import {
  Badge,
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
  useToast,
} from '@mindra-ui';

import { formatPolicyValue } from '../format';
import { useApplyPolicyYearMutation, usePolicyYearQuery } from '../hooks';
import { findPolicyErrorText } from '../policy-error-text';
import styles from './accounting-policy.module.css';
import { PolicyChoiceDialog } from './policy-choice-dialog';

import type { IAccountingPolicyChoice } from '@finny/shared';

import type { IAccountingPolicyScreenProps } from './accounting-policy-screen';

interface IPolicyYearSectionProps extends IAccountingPolicyScreenProps {
  company: string;
  fiscalYearId: string;
}

/**
 * Lựa chọn bước 2 to 5: the 11 choices of a year. Until "Áp dụng cho năm" the suggestion shows
 * with the note of issue #28 and no "Sửa"; dòng 1 and 10 never change. Without "Đổi chính sách"
 * the table is read only (4a), and the note does not name the button they do not have (bước 3).
 */
export const PolicyYearSection = ({
  company,
  fiscalYearId,
  loading,
  renderError,
}: IPolicyYearSectionProps) => {
  const { t } = useTranslation('accountingPolicy');
  const { t: tCommon } = useTranslation('common');
  const { showToast } = useToast();
  const query = usePolicyYearQuery(fiscalYearId);
  const [editing, setEditing] = useState<IAccountingPolicyChoice | null>(null);
  const canChange = useWritePermission(EAuditModule.Fin02, EPermissionAction.ChangePolicy);
  const apply = useApplyPolicyYearMutation(() => {
    showToast(t('policy.toast.applied', { year: query.data?.year ?? '', company }));
  });

  if (query.isPending) return loading;
  if (query.isError) {
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    return renderError({
      onRetry: () => {
        void query.refetch();
      },
      requestId,
    });
  }
  const { year, isApplied, choices } = query.data;
  const notAppliedKey = canChange ? 'policy.notApplied' : 'policy.notAppliedReadOnly';
  const lockedCount = choices.filter((choice) => choice.isFixed || choice.isLocked).length;
  const renderAction = (choice: IAccountingPolicyChoice) => {
    if (choice.isFixed) return <span className="mindra-text-sm-regular">{t('policy.fixed')}</span>;
    if (!canChange || !isApplied || choice.isLocked) return null;
    return (
      <Button onClick={() => setEditing(choice)} size="sm" variant="ghost">
        {t('action.edit')}
      </Button>
    );
  };

  return (
    <Card>
      <div className={styles.cardHead}>
        <h2 className={cn(styles.title, 'mindra-text-md-semibold')}>
          {t('policy.tableTitle', { year })}
        </h2>
        <span className={cn(styles.muted, 'mindra-text-xs-regular')}>
          {t('policy.count', { count: choices.length, locked: lockedCount })}
        </span>
        {canChange && !isApplied ? (
          <Button disabled={apply.isPending} onClick={() => apply.mutate(fiscalYearId)}>
            {t('policy.apply')}
          </Button>
        ) : null}
      </div>
      {isApplied ? null : <Callout title={t(notAppliedKey, { year })} tone="info" />}
      {canChange ? null : <Callout title={t('policy.noRight', { company })} tone="info" />}
      {apply.error ? (
        <Callout title={findPolicyErrorText(apply.error, t, tCommon)} tone="destructive" />
      ) : null}
      <DataGrid>
        <GridHead>
          <GridRow>
            <GridHeaderCell>{t('policy.column.name')}</GridHeaderCell>
            <GridHeaderCell>{t('policy.column.value')}</GridHeaderCell>
            <GridHeaderCell>{t('policy.column.legalBasis')}</GridHeaderCell>
            <GridHeaderCell>{t('policy.column.regulation')}</GridHeaderCell>
            <GridHeaderCell>{t('policy.column.status')}</GridHeaderCell>
            <GridHeaderCell />
          </GridRow>
        </GridHead>
        <GridBody>
          {choices.map((choice) => (
            <GridRow key={choice.key}>
              <GridCell>{t(`policy.name.${choice.key}`)}</GridCell>
              <GridCell>{formatPolicyValue(choice.key, choice.value, t)}</GridCell>
              <GridCell>{choice.legalBasis}</GridCell>
              <GridCell>{choice.regulation?.documentNo ?? ''}</GridCell>
              <GridCell>
                <Badge variant="secondary">
                  {choice.isFixed || choice.isLocked
                    ? t('policy.status.locked')
                    : t('policy.status.open')}
                </Badge>
              </GridCell>
              <GridCell>{renderAction(choice)}</GridCell>
            </GridRow>
          ))}
        </GridBody>
      </DataGrid>
      {editing ? (
        <PolicyChoiceDialog
          choice={editing}
          fiscalYearId={fiscalYearId}
          onCancel={() => setEditing(null)}
          year={year}
          onSaved={() => {
            showToast(t('policy.toast.saved', { name: t(`policy.name.${editing.key}`) }));
            setEditing(null);
          }}
        />
      ) : null}
    </Card>
  );
};
