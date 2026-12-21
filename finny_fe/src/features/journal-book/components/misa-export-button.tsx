import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatMonth, useAccountingOverviewQuery } from '@/features/journal';
import { getErrorTextKey, hasErrorCode } from '@/lib';
import { Button, formatVnNumber, useToast } from '@mindra-ui';

import { useGeneralJournalQuery } from '../hooks';
import { toGeneralJournalQuery } from '../search-params';
import { useGeneralJournalParams } from '../use-general-journal-params';
import { useMisaExport } from '../use-misa-export';
import { MisaExportDialog } from './misa-export-dialog';
import {
  MisaBlockedDialog,
  MisaCatchUpDialog,
  MisaDownloadFailedDialog,
  MisaNothingNewDialog,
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
 * The dialogs of an export to MISA, one at a time: the period, then what the check found (11a,
 * 11c, 11d, 11e). Once the file is saved the dialog closes with a toast (Figma 1475:258393).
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
  const { step, submit, confirmCatchUp, retryDownload, isPending } = useMisaExport(handleDone);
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
    const code = SHARED_ERRORS.find((each) => hasErrorCode(error, each));
    return code
      ? t(`journal:errors.${code}`, { company })
      : t(getErrorTextKey(error), { ns: 'common' });
  };

  switch (step.kind) {
    case 'blocked':
      return <MisaBlockedDialog blockers={step.blockers} onClose={handleClose} />;
    case 'nothingNew':
      return <MisaNothingNewDialog onClose={handleClose} period={monthOf(step.periodId)} />;
    case 'catchUp':
      return (
        <MisaCatchUpDialog
          isPending={isPending}
          onClose={handleClose}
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
          emptyPeriodId={step.emptyPeriodId}
          error={errorText(step.error)}
          isPending={isPending}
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
  const [params] = useGeneralJournalParams();
  const journal = useGeneralJournalQuery(toGeneralJournalQuery(params)).data;
  const overview = useAccountingOverviewQuery().data;
  const [isOpen, setIsOpen] = useState(false);

  if (!journal?.meta.canExportMisa || !overview) return null;
  return (
    <>
      <Button onClick={() => setIsOpen(true)} type="button" variant="outline">
        {t('misa.open')}
      </Button>
      {isOpen ? (
        <MisaExportFlow
          defaultPeriodId={params.period ?? overview.currentPeriodId ?? ''}
          onClose={() => setIsOpen(false)}
          periods={overview.periods}
        />
      ) : null}
    </>
  );
};
