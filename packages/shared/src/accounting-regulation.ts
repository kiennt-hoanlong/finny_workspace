import { IStoredFileRef } from './stored-file';

/**
 * FIN-02 UC 4.7: the accounting regulations a company issued (Bảng 4.7a). The values of
 * `ERegulationTopic` match the Prisma enum `RegulationTopic`.
 */

export const ERegulationTopic = {
  Voucher: 'VOUCHER',
  Account: 'ACCOUNT',
  Ledger: 'LEDGER',
  ExchangeRate: 'EXCHANGE_RATE',
  Provision: 'PROVISION',
  Other: 'OTHER',
} as const;

export type ERegulationTopic = (typeof ERegulationTopic)[keyof typeof ERegulationTopic];

/** Bảng 4.7a dòng 2. */
export const REGULATION_DOCUMENT_NO_MAX_LENGTH = 50;

/** A regulation as a row of "Quy chế hạch toán" shows it. */
export interface IAccountingRegulation {
  id: string;
  documentNo: string;
  /** YYYY-MM-DD. */
  issuedOn: string;
  /** YYYY-MM-DD. */
  appliesFrom: string;
  topic: ERegulationTopic;
  content: string;
  signedFile: IStoredFileRef | null;
  /** Bảng 4.7a dòng 7: no signed file yet. */
  isMissingFile: boolean;
  /**
   * A policy choice or an unlocked account points at it: its number, topic and start date are
   * locked and it cannot be deleted (QT-34 b, issue #27).
   */
  isReferenced: boolean;
  /** 3b: a policy choice points at it; named first when both do (issue #27). */
  isReferencedByPolicy: boolean;
  /** Issue #27: the accounts whose posting lock was lifted on it. */
  unlockedAccountCodes: string[];
  /** The version an edit or a deletion of it is made on (`expectedUpdatedAt`). */
  updatedAt: string;
}

/** A signed file replaced by a newer one, kept as "Đã thay" (Quy chế bước 3). */
export interface IReplacedRegulationFile extends IStoredFileRef {
  replacedAt: string;
}

/** Quy chế bước 1: the detail, with what points at the regulation. */
export interface IAccountingRegulationDetail extends IAccountingRegulation {
  policyChoices: { year: number; policyKey: string }[];
  accounts: { id: string; code: string }[];
  replacedFiles: IReplacedRegulationFile[];
}

export interface IRegulationQuery {
  topic?: ERegulationTopic;
  isMissingFile?: boolean;
}

/** The fields of the add and edit forms (Bảng 4.7a). */
export interface IRegulationInput {
  documentNo: string;
  issuedOn: string;
  appliesFrom: string;
  topic: ERegulationTopic;
  content: string;
  /** A file uploaded by `POST /files`; `null` keeps none. */
  signedFileId: string | null;
}

export interface IUpdateRegulationInput extends IRegulationInput {
  /** `updatedAt` as the form read it: a newer one is refused (FIN-01 mục 6 dòng 7). */
  expectedUpdatedAt: string;
}

/** What a regulation picker offers (policy choices, lifting a posting lock). */
export interface IRegulationOption {
  id: string;
  documentNo: string;
  topic: ERegulationTopic;
  isMissingFile: boolean;
}
