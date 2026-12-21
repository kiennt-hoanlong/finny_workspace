import { Prisma } from '@prisma/client';

/**
 * A stored file no record holds and none ever held: uploaded for a form that was not sent yet.
 * Only such a file is attached, and only such a file is removed by the 02:00 job; a file taken off
 * its record, or left by a deleted one, is a document to keep (FIN-21 QT-22).
 */
export const NEVER_ATTACHED_FILE_WHERE = {
  attachedAt: null,
  payrollAccountRequest: null,
  fiscalYearTaxNotices: { none: {} },
  fiscalYearStatements: { none: {} },
  cashSourceConfirmations: { none: {} },
  regulationSignedFiles: { none: {} },
  replacedFileRecords: { none: {} },
  journalEntryAttachments: { none: {} },
  balanceDiscrepancyAttachments: { none: {} },
  payrollImports: { none: {} },
  misaExports: { none: {} },
} as const satisfies Prisma.StoredFileWhereInput;
