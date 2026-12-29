import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatMonth } from '@/features/journal';
import { getErrorTextWithCode, hasErrorCode, isConnectionLost, isFailedMidway } from '@/lib';
import { Button, formatVnNumber, useToast } from '@mindra-ui';

import { useMisaExport } from '../use-misa-export';
import { useMisaPeriods } from '../use-misa-periods';
import { MisaExportDialog } from './misa-export-dialog';
import {
  MisaBlockedDialog,
  MisaCatchUpDialog,
  MisaDownloadFailedDialog,
} from './misa-export-notices';

import type { IAccountingOverviewPeriod, IMisaExport } from '@finny/shared';

import type { TMisaExportFormValues } from '../form-schemas';

/** Refusals of the export whose sentence the journal feature keeps for every flow. */
const SHARED_ERRORS = [
  EApiErrorCode.MisaExportStale,
  EApiErrorCode.LedgerBusy,
  EApiErrorCode.CompanyInactive,
] as const;

interface IMisaExportFlowProps {
  periods: readonly IAccountingOverviewPeriod[];
  defaultPeriodId: string;
  onClose: () => void;
}

/**
 * The dialogs of an export to MISA, one at a time: the period, which says itself that there is
 * nothing to export (11a, 11d), then what else the check found (11c, 11e). Once the file is saved
 * the dialog closes with a toast (Figma 1665:224098).
 */
const MisaExportFlow = ({ periods, defaultPeriodId, onClose }: IMisaExportFlowProps) => {
  const { t } = useTranslation(['journalBook', 'journal', 'common']);
  const { showToast } = useToast();
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  // What was sent last: the dialog of the period opens with it again after a question.
  const [sent, setSent] = useState<TMisaExportFormValues>({
    periodId: defaultPeriodId,
    onlyNew: false,
  });
  const monthOf = (periodId: string): string => {
    const period = periods.find(({ id }) => id === periodId);
    return period ? formatMonth(period.startDate) : '';
  };
  const handleDone = (made: IMisaExport): void => {
    // Entries, not `lineCount`: the file has a row for each debit against a credit, the journal two.
    const total = formatVnNumber(made.entryCount, 0);
    showToast(t('misa.done', { period: monthOf(made.periodId), total, file: made.fileName }));
    onClose();
  };
  const { step, submit, confirmCatchUp, cancelCatchUp, retryDownload, isPending } =
    useMisaExport(handleDone);
  // Not while a request runs: the export would be made all the same, its file and its toast lost.
  const handleClose = (): void => {
    if (!isPending) onClose();
  };
  const handleSubmit = (values: TMisaExportFormValues): void => {
    setSent(values);
    submit(values);
  };
  const errorText = (error: unknown): string | undefined => {
    if (error === null) return undefined;
    const shared = SHARED_ERRORS.find((each) => hasErrorCode(error, each));
    if (shared) return t(`journal:errors.${shared}`, { company });
    // MSG-CHUNG-36: the export writes many records, or none.
    if (isFailedMidway(error) && !isConnectionLost(error)) return t('misa.failed');
    const { key, code } = getErrorTextWithCode(error);
    return t(key, { ns: 'common', code });
  };

  switch (step.kind) {
    case 'blocked':
      return <MisaBlockedDialog blockers={step.blockers} onClose={handleClose} />;
    case 'catchUp':
      return (
        <MisaCatchUpDialog
          isPending={isPending}
          onClose={cancelCatchUp}
          onConfirm={confirmCatchUp}
          period={monthOf(step.input.periodId)}
        />
      );
    case 'downloadFailed':
      return (
        <MisaDownloadFailedDialog
          isPending={isPending}
          onClose={handleClose}
          onConfirm={retryDownload}
          period={monthOf(step.made.periodId)}
        />
      );
    default:
      return (
        <MisaExportDialog
          defaultValues={sent}
          error={errorText(step.error)}
          isPending={isPending}
          nothingFound={step.nothingFound}
          onClose={handleClose}
          onSubmit={handleSubmit}
          periods={periods}
        />
      );
  }
};

/**
 * "Xuất sang MISA" at the head of "Sổ Nhật ký chung" (UC 4.7 bước 11, 11f): shown when the backend
 * says the user may export (`meta.canExportMisa`). The dialog opens on the period of the journal.
 */
export const MisaExportButton = () => {
  const { t } = useTranslation('journalBook');
  const misa = useMisaPeriods();
  const [isOpen, setIsOpen] = useState(false);

  if (!misa?.canExport) return null;
  return (
    <>
      <Button onClick={() => setIsOpen(true)} type="button" variant="outline">
        {t('misa.open')}
      </Button>
      {isOpen ? (
        <MisaExportFlow
          defaultPeriodId={misa.shownPeriodId}
          onClose={() => setIsOpen(false)}
          periods={misa.periods}
        />
      ) : null}
    </>
  );
};
