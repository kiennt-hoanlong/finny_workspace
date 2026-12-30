import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatJournalErrorCode, formatMonth, readLockedPeriod } from '@/features/journal';
import { getErrorTextKey, hasErrorCode, isApiError, isSaveLost } from '@/lib';

import { formatFileIssue } from './file-text';
import { PAYROLL_FILE_MAX_MB } from './form-schemas';
import { formatSalaryMonth } from './format';
import {
  readCatchUpRange,
  readMonthTakenImportId,
  readPayrollAccountErrors,
  readPayrollFileIssue,
} from './issues';

import type { EPayrollImportAccount, IAccountingCatchUpRange } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IPayrollImportUpload } from './types';

/** Why "Nhập" was refused, each sentence for the place it is told at. */
export interface IImportPayrollProblem {
  monthText?: string;
  /** The import that holds the month already (UC 4.16 2i), to open. */
  takenImportId?: string | null;
  fileText?: string;
  accountTexts?: Partial<Record<EPayrollImportAccount, string>>;
  /** About none of the boxes: told above them. */
  noticeText?: string;
}

const PAYLOAD_TOO_LARGE = 413;

type TImportText = TFunction<'payrollImport'>;

interface ISentImport {
  upload: IPayrollImportUpload;
  /** The months the company catches up on, as the page read them. */
  catchUp: IAccountingCatchUpRange;
  company: string;
}

/** 1b, 2h, 2i: what the month was refused for. */
const describeMonthRefusal = (
  t: TImportText,
  error: Error,
  { upload: { salaryMonth }, catchUp, company }: ISentImport,
): IImportPayrollProblem | null => {
  const month = formatSalaryMonth(salaryMonth);
  if (hasErrorCode(error, EApiErrorCode.PayrollImportMonthTaken)) {
    return {
      monthText: t('dialog.month.taken', { month, company }),
      takenImportId: readMonthTakenImportId(error),
    };
  }
  if (hasErrorCode(error, EApiErrorCode.PayrollImportMonthOutOfRange)) {
    const { from, to } = readCatchUpRange(error) ?? catchUp;
    const range = { from: formatMonth(from), to: formatMonth(to) };
    return { monthText: t('dialog.month.outOfRange', { month, ...range }) };
  }
  if (hasErrorCode(error, EApiErrorCode.PayrollImportMonthWithoutPeriod)) {
    return { monthText: t('dialog.month.noPeriod', { month }) };
  }
  if (hasErrorCode(error, EApiErrorCode.PeriodLocked)) {
    const period = formatSalaryMonth(readLockedPeriod(error) ?? salaryMonth);
    return { monthText: t('dialog.month.periodLocked', { period }) };
  }
  return null;
};

/** 2a: what keeps the file from being taken in at all. */
const describeFileRefusal = (t: TImportText, error: Error, { name }: File): string | null => {
  if (hasErrorCode(error, EApiErrorCode.UploadFileTypeNotAllowed)) {
    return t('dialog.file.wrongType', { name });
  }
  if (hasErrorCode(error, EApiErrorCode.UploadFileInvalid)) return t('dialog.file.unreadable');
  // A proxy in between may refuse it first, in words of its own.
  if (
    hasErrorCode(error, EApiErrorCode.UploadFileTooLarge) ||
    isApiError(error, PAYLOAD_TOO_LARGE)
  ) {
    return t('dialog.file.tooLarge', { name, size: PAYROLL_FILE_MAX_MB });
  }
  const issue = readPayrollFileIssue(error);
  return issue && formatFileIssue(t, issue);
};

/** 1b: a box left empty, or an account that was stopped or divided since the dialog opened. */
const describeAccountRefusals = (
  t: TImportText,
  error: Error,
): IImportPayrollProblem['accountTexts'] | null => {
  const refused = readPayrollAccountErrors(error);
  if (refused.length === 0) return null;
  return Object.fromEntries(
    refused.map(({ field, code: reason, mentions: [code, substitute] }) => {
      if (reason !== EApiErrorCode.PayrollImportAccountUnusable) {
        const account = t(`dialog.account.label.${field}`);
        return [field, t('dialog.account.required', { account })];
      }
      return [
        field,
        substitute
          ? t('dialog.account.unusableSubstitute', { code, substitute })
          : t('dialog.account.unusable', { code }),
      ];
    }),
  );
};

interface IRefusedImport {
  error: Error | null;
  /** What was sent. */
  upload: IPayrollImportUpload | undefined;
  catchUp: IAccountingCatchUpRange;
}

/** The words for a refused "Nhập" (route 8.3), under the box each is about, the rest above all. */
export const useImportPayrollProblem = ({
  error,
  upload,
  catchUp,
}: IRefusedImport): IImportPayrollProblem | null => {
  const { t } = useTranslation('payrollImport');
  const { t: tJournal } = useTranslation('journal');
  const { t: tCommon } = useTranslation('common');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  if (!error || !upload) return null;

  const monthProblem = describeMonthRefusal(t, error, { upload, catchUp, company });
  if (monthProblem) return monthProblem;
  // MSG-CHUNG-35: the file did not get through. One that ran out of time may have: said above all.
  const fileText = isSaveLost(error)
    ? tCommon('error.connectionLost')
    : describeFileRefusal(t, error, upload.file);
  if (fileText) return { fileText };
  const accountTexts = describeAccountRefusals(t, error);
  if (accountTexts) return { accountTexts };
  // The file sent again answers with the import it made, which someone cancelled in the meantime.
  if (hasErrorCode(error, EApiErrorCode.PayrollImportStale)) {
    return { noticeText: tCommon('error.doneBySomeoneElse') };
  }
  const journalText = isApiError(error)
    ? formatJournalErrorCode(tJournal, error.code, company)
    : null;
  return { noticeText: journalText ?? tCommon(getErrorTextKey(error)) };
};
