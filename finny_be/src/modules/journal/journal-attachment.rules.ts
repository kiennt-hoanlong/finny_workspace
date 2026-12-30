import {
  EExchangeRateType,
  EJournalEntryOrigin,
  EManualEntryControl,
  EMissingAttachmentReason,
} from '@finny/shared';

/** What decides whether an entry needs a file. */
export interface IAttachmentCheck {
  origin: EJournalEntryOrigin;
  /** FIN-02 asks for the original of this document type, at the company and on the document date. */
  isFileAskedByDocumentType: boolean;
  lines: readonly {
    /** Of the account of the line, at the company. */
    manualEntryControl: EManualEntryControl;
    rateType: EExchangeRateType | null;
  }[];
  /** Files attached and not detached, the basis of a reversal included. */
  attachedFileCount: number;
}

/**
 * The entries of an import: its file stays with the import, where fewer people may open it (QT-82 i;
 * UC 4.17, "Tệp Excel").
 */
export const ORIGINS_WITH_IMPORT_FILE: readonly EJournalEntryOrigin[] = [
  EJournalEntryOrigin.PayrollImport,
  EJournalEntryOrigin.EntryImport,
];

/**
 * Why an entry should have a file and has none (QT-11, QT-68, QT-70); empty when all is well. It
 * never stops a posting: it puts the label "Thiếu tệp" on the entry. Worked out when the entry is
 * read, since FIN-02 may stop asking for the file (QT-11 e).
 */
export const findMissingAttachmentReasons = ({
  origin,
  isFileAskedByDocumentType,
  lines,
  attachedFileCount,
}: IAttachmentCheck): EMissingAttachmentReason[] => {
  if (attachedFileCount > 0 || ORIGINS_WITH_IMPORT_FILE.includes(origin)) return [];

  const reasons: EMissingAttachmentReason[] = [];
  if (isFileAskedByDocumentType) reasons.push(EMissingAttachmentReason.DocumentType);
  const isOnSensitiveAccount = lines.some(
    ({ manualEntryControl }) => manualEntryControl === EManualEntryControl.Sensitive,
  );
  if (origin === EJournalEntryOrigin.Manual && isOnSensitiveAccount) {
    reasons.push(EMissingAttachmentReason.SensitiveAccount);
  }
  if (lines.some(({ rateType }) => rateType === EExchangeRateType.Contract)) {
    reasons.push(EMissingAttachmentReason.ContractRate);
  }
  return reasons;
};

export const isMissingAttachment = (check: IAttachmentCheck): boolean =>
  findMissingAttachmentReasons(check).length > 0;
