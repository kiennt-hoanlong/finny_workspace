import { useRef, useState } from 'react';

import { AUDIT_EXPORT_MAX_ROWS, EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { usePermission } from '@/features/access';
import { BusyButton, useToast } from '@mindra-ui';

import { startAuditExportRun } from '../export-run';
import { useAuditExportCountMutation, useAuditExportRun } from '../hooks';
import { AuditExportDialog } from './audit-export-dialog';

import type { IAuditExportCount, IAuditLogQuery } from '@finny/shared';

/** What the dialog shows: the count read, or why it could not be. */
type TAsked =
  /** With the filters that were counted: the file is asked for under those, whatever the list is under by then. */
  { counted: IAuditExportCount; filter: IAuditLogQuery } | { error: unknown };

interface IAuditExportButtonProps {
  /** The filters the list on screen is under: the ones in force, not a box being typed in. */
  filter: IAuditLogQuery;
}

/**
 * "Xuất Excel" of the screen "Nhật ký truy cập" (FIN-21 UC-04), for whoever holds the View and the
 * Export cells of FIN-21 (A1). The press counts the lines first: none (E1) or too many (E3) is said
 * in the corner of the screen and nothing is asked; otherwise the dialog asks. The export itself
 * belongs to the tab, not to this button: `AuditExportNotices` tells its outcome.
 */
export const AuditExportButton = ({ filter }: IAuditExportButtonProps) => {
  const { t } = useTranslation('auditExport');
  const { t: tCommon } = useTranslation('common');
  const { showToast } = useToast();
  const mayExport = usePermission(EAuditModule.Fin21, EPermissionAction.Export);
  const run = useAuditExportRun();
  const { mutate, isPending } = useAuditExportCountMutation();
  const [asked, setAsked] = useState<TAsked | null>(null);
  // A second press lands before the button is disabled: it must not count twice.
  const isCounting = useRef(false);
  const isRunning = run.status === 'running';

  const read = (): void => {
    if (isCounting.current) return;
    isCounting.current = true;
    mutate(filter, {
      onSuccess: (counted) => {
        if (counted.count === 0) showToast(t('errors.empty'), 'destructive');
        else if (counted.count > AUDIT_EXPORT_MAX_ROWS) {
          showToast(t('errors.tooLarge'), 'destructive');
        } else setAsked({ counted, filter });
      },
      onError: (error) => {
        setAsked({ error });
      },
      onSettled: () => {
        isCounting.current = false;
      },
    });
  };

  // With the dialog open the button is behind it: a press that still reaches it asks nothing.
  const count = (): void => {
    if (!asked) read();
  };

  const counted = asked && 'counted' in asked ? asked.counted : null;
  const confirm = (): void => {
    if (asked && 'counted' in asked && asked.counted.upToSeq !== null) {
      startAuditExportRun({ filter: asked.filter, upToSeq: asked.counted.upToSeq });
    }
  };
  // The file is saved: the dialog that asked for it has nothing left to ask.
  if (asked && run.status === 'done') setAsked(null);

  if (!mayExport) return null;
  return (
    <>
      <BusyButton
        busyLabel={tCommon('processing')}
        isBusy={isPending || isRunning}
        onClick={count}
        type="button"
        variant="outline"
      >
        {t('button')}
      </BusyButton>
      {asked !== null && (
        <AuditExportDialog
          count={counted?.count ?? null}
          countError={'error' in asked ? asked.error : null}
          isRunning={isRunning}
          onConfirm={confirm}
          onClose={() => {
            setAsked(null);
          }}
          onRetryCount={() => {
            setAsked(null);
            read();
          }}
        />
      )}
    </>
  );
};
