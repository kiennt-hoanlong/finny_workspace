import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { Card, cn } from '@mindra-ui';

import { formatAmount } from '../format';
import { CardHead } from './card-head';
import { EvidenceFiles } from './evidence-files';
import styles from './reconciliation.module.css';
import { ResolutionResult } from './resolution-result';
import { ResolveForm } from './resolve-form';
import { useLineLabels } from './use-line-labels';

import type { IBalanceDiscrepancy, IDiscrepancySubject } from '@finny/shared';

/** How a line was closed. A line still open has none. */
type TLineResult = Pick<
  IBalanceDiscrepancy,
  'resolution' | 'resolvedBy' | 'resolvedAt' | 'closedByRun' | 'note' | 'attachments'
>;

interface IResolveCardProps {
  /** Any open line of the group; a closed line is named by its own id. */
  discrepancyId: string;
  subject: Pick<IDiscrepancySubject, 'account' | 'party' | 'payrollMasked' | 'difference'>;
  /** Given for a line of a run: once it is closed, the card shows how. */
  result?: TLineResult;
  isStarting: boolean;
  onRecalculate: (note: string) => void;
}

/**
 * The card "Xử lý chênh lệch" of the line chosen in the table above (Figma 736:356150). An open
 * line: the form for whoever holds "Xác nhận chênh lệch" at an active company, "Bạn chỉ có quyền
 * xem" for anyone else (7a, QT-61 c: by cell, never by role name). A closed line: how it was closed.
 */
export const ResolveCard = ({
  discrepancyId,
  subject,
  result,
  isStarting,
  onRecalculate,
}: IResolveCardProps) => {
  const { t } = useTranslation('reconciliation');
  const { getParty } = useLineLabels();
  const canConfirm = useWritePermission(EAuditModule.Fin13, EPermissionAction.ConfirmDifference);
  const resolution = result?.resolution ?? null;
  const isViewOnly = resolution === null && !canConfirm;
  const aside = t(isViewOnly ? 'resolve.lineViewOnly' : 'resolve.line', {
    line: [subject.account.code, getParty(subject)].filter(Boolean).join(' · '),
    difference: formatAmount(subject.difference),
  });

  return (
    <Card className={styles.listCard}>
      <CardHead aside={aside} title={t('resolve.title')} />
      {resolution !== null && result ? (
        <ResolutionResult
          note={result.note}
          resolution={resolution}
          resolvedAt={result.resolvedAt}
          resolver={result.resolvedBy ?? result.closedByRun?.triggeredBy ?? null}
          files={
            result.attachments.length > 0 ? (
              <EvidenceFiles attachments={result.attachments} discrepancyId={discrepancyId} />
            ) : null
          }
        />
      ) : null}
      {resolution === null && canConfirm ? (
        // A form per line: the note of one line never shows on another.
        <ResolveForm
          key={discrepancyId}
          discrepancyId={discrepancyId}
          isStarting={isStarting}
          onRecalculate={onRecalculate}
        />
      ) : null}
      {isViewOnly ? (
        <p className={cn(styles.viewOnly, 'mindra-text-sm-regular')}>{t('resolve.viewOnly')}</p>
      ) : null}
    </Card>
  );
};
