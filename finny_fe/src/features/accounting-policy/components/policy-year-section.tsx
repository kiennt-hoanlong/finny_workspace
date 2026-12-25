import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { LeaveFormQuestion } from '@/features/approval';
import { getFieldErrors, isApiError } from '@/lib';
import { Button, Callout, Card, cn, useToast } from '@mindra-ui';

import { usePolicyYearQuery } from '../hooks';
import { findApplyErrorText } from '../policy-error-text';
import { usePolicyYearEditor } from '../use-policy-year-editor';
import styles from './accounting-policy.module.css';
import { PolicyChoiceDialog } from './policy-choice-dialog';
import { PolicyChoiceTable } from './policy-choice-table';

import type { IAccountingPolicyYear } from '@finny/shared';

import type { IAccountingPolicyScreenProps } from './accounting-policy-screen';

interface IPolicyYearCardProps {
  company: string;
  data: IAccountingPolicyYear;
}

interface IPolicyYearSectionProps extends IAccountingPolicyScreenProps {
  company: string;
  fiscalYearId: string;
}

const PolicyYearCard = ({ company, data }: IPolicyYearCardProps) => {
  const { t } = useTranslation('accountingPolicy');
  const { t: tCommon } = useTranslation('common');
  const { showToast } = useToast();
  const canChange = useWritePermission(EAuditModule.Fin02, EPermissionAction.ChangePolicy);
  const { year, isApplied } = data;
  const editor = usePolicyYearEditor(data, {
    onApplied: () => showToast(t('policy.toast.applied', { year, company })),
    onSaved: (key) => showToast(t('policy.toast.saved', { name: t(`policy.name.${key}`) })),
  });
  const { choices, editing, apply } = editor;
  const lockedCount = choices.filter((choice) => choice.isFixed || choice.isLocked).length;
  // A refusal of the values is said at their rows.
  const applyRefusal =
    apply.error && getFieldErrors(apply.error).length === 0
      ? findApplyErrorText(apply.error, t, tCommon)
      : null;
  const notAppliedKey = canChange ? 'policy.notApplied' : 'policy.notAppliedReadOnly';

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
          <Button disabled={apply.isPending} onClick={apply.send}>
            {t('policy.apply')}
          </Button>
        ) : null}
      </div>
      {isApplied ? null : <Callout title={t(notAppliedKey, { year })} tone="info" />}
      {canChange ? null : <Callout title={t('policy.noRight', { company })} tone="info" />}
      {applyRefusal ? <Callout title={applyRefusal} tone="destructive" /> : null}
      {editor.isLockTold ? (
        <Callout
          title={t('error.POLICY_YEAR_LOCKED', { year, nextYear: year + 1 })}
          tone="destructive"
        />
      ) : null}
      <PolicyChoiceTable
        applyError={apply.error}
        canChange={canChange}
        choices={choices}
        isApplying={apply.isPending}
        onEdit={editor.edit}
      />
      {editing ? (
        <PolicyChoiceDialog
          choice={editing}
          error={editor.update.error}
          isSaving={editor.update.isPending}
          onCancel={editor.cancel}
          onSave={(input) => editor.save(editing.key, input)}
          year={year}
        />
      ) : null}
      <LeaveFormQuestion {...editor.leaveQuestion} />
    </Card>
  );
};

/**
 * Lựa chọn bước 2 to 5: the 11 choices of a year. Until "Áp dụng cho năm" what is suggested shows,
 * and may be changed on the screen first. Without "Đổi chính sách" the table is read only (4a),
 * and the note does not name the button they do not have.
 */
export const PolicyYearSection = ({
  company,
  fiscalYearId,
  loading,
  renderError,
}: IPolicyYearSectionProps) => {
  const query = usePolicyYearQuery(fiscalYearId);

  if (query.isPending) return loading;
  // Read before, the choices stay when reading them again fails, with what was changed on them.
  if (query.isLoadingError) {
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    return renderError({
      onRetry: () => {
        void query.refetch();
      },
      requestId,
    });
  }
  return <PolicyYearCard company={company} data={query.data} />;
};
