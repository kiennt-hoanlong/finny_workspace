/**
 * "Tệp đính kèm" of a partner (FIN-03 UC 4.3 step 1; FIN-21 UC-05 to UC-07). Every company shares the
 * directory, so a file of a partner belongs to none of them and is kept for good. Attaching, editing
 * and taking off need the Update cell of FIN-03, seeing and opening a file the View cell. A merged
 * partner keeps its files to be read.
 */
import type { ERecordFileCategory, IUploadedStoredFile } from './stored-file';
import type { IUserRef } from './user';

/** A row of "Tệp đính kèm", in the order the files were attached. */
export interface IPartnerAttachment {
  id: string;
  fileName: string;
  sizeBytes: number;
  category: ERecordFileCategory | null;
  note: string | null;
  /** Of the file: it stays with a file used again on this partner, or brought by a merge. */
  uploadedBy: IUserRef;
  uploadedAt: string;
  /** How many records hold the file, this partner among them, whoever may view them. */
  recordCount: number;
  /** Sent back with an edit, which is refused once somebody changed the row. */
  updatedAt: string;
}

/** What a file may be attached to. */
export const EFileRecordKind = {
  Partner: 'PARTNER',
  JournalEntry: 'JOURNAL_ENTRY',
} as const;

export type EFileRecordKind = (typeof EFileRecordKind)[keyof typeof EFileRecordKind];

/** A record that holds a file, one the caller may view. */
export type TFileRecord =
  | { kind: typeof EFileRecordKind.Partner; id: string; code: string; name: string }
  | {
      kind: typeof EFileRecordKind.JournalEntry;
      id: string;
      /** A draft the system is to number has none. */
      number: string | null;
      /** `YYYY-MM-DD`. */
      postingDate: string;
      companyName: string;
    };

/** "Đang gắn với N bản ghi" opened (FIN-21 UC-06 step 4). */
export interface IFileRecords {
  records: TFileRecord[];
  /** "và 1 bản ghi bạn không có quyền xem". */
  hiddenCount: number;
}

/** A file of the same content kept already: "Tệp đã có trong kho tệp" (FIN-21 UC-05 A2). */
export interface IPartnerFileDuplicate {
  storedFileId: string;
  fileName: string;
  uploadedAt: string;
  /** "Đang gắn với": those the caller may view. Empty: the line is left out. */
  records: TFileRecord[];
}

/** The answer of `POST /partners/attachments/upload`: a file kept, not attached yet. */
export interface IUploadedPartnerFile extends Omit<IUploadedStoredFile, 'duplicateOf'> {
  /** Looked for among the files of every company where the caller holds a role, and the shared ones. */
  duplicateOf: IPartnerFileDuplicate | null;
}

/** What a person says of a file. */
export interface IRecordFileDescription {
  category: ERecordFileCategory | null;
  note: string | null;
}

/** The body of `POST /partners/:id/attachments`. */
export interface IAttachPartnerFileInput extends IRecordFileDescription {
  /** What the upload answered: only its uploader attaches it. */
  storedFileId: string;
  /**
   * "Dùng tệp đã có": the `duplicateOf` of that upload, attached instead of it. The copy uploaded is
   * then never kept.
   */
  existingFileId: string | null;
}

/** The body of `PUT /partners/:id/attachments/:attachmentId`. */
export interface IUpdatePartnerAttachmentInput extends IRecordFileDescription {
  /** The `updatedAt` the page read. */
  expectedUpdatedAt: string;
}
