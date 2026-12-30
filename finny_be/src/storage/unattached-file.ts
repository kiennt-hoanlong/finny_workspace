import { Prisma } from '@prisma/client';

/** A stored file no record holds now, whether or not one was taken for a form. */
export const HELD_BY_NO_RECORD_WHERE = {
  payrollAccountRequest: null,
  fiscalYearTaxNotices: { none: {} },
  fiscalYearStatements: { none: {} },
  cashSourceConfirmations: { none: {} },
  regulationSignedFiles: { none: {} },
  replacedFileRecords: { none: {} },
  journalEntryAttachments: { none: {} },
  misaVersionAttachments: { none: {} },
  balanceDiscrepancyAttachments: { none: {} },
  payrollImports: { none: {} },
  entryImports: { none: {} },
  misaExports: { none: {} },
  partnerAttachments: { none: {} },
} as const satisfies Prisma.StoredFileWhereInput;

/**
 * A stored file no record holds and none ever held: uploaded for a form that was not sent yet.
 * Only such a file is attached, and only such a file is removed by the 02:00 job; a file taken off
 * its record, or left by a deleted one, is a document to keep (FIN-21 QT-22).
 */
export const NEVER_ATTACHED_FILE_WHERE = {
  attachedAt: null,
  ...HELD_BY_NO_RECORD_WHERE,
} as const satisfies Prisma.StoredFileWhereInput;
