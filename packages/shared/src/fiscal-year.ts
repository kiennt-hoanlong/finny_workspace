/**
 * FIN-02 fiscal years and accounting periods (UC 4.3): the values and shapes the backend and the
 * frontend both use. Dates are calendar days, `yyyy-mm-dd`.
 */

/** The status of a fiscal year and of an accounting period (QT-23). */
export const ELockStatus = {
  Open: 'OPEN',
  Locked: 'LOCKED',
} as const;

export type ELockStatus = (typeof ELockStatus)[keyof typeof ELockStatus];

/** The two files a fiscal year holds (Bảng 4.3 rows 9 and 12). */
export const EFiscalYearFileKind = {
  TaxNotice: 'TAX_NOTICE',
  Statements: 'STATEMENTS',
} as const;

export type EFiscalYearFileKind = (typeof EFiscalYearFileKind)[keyof typeof EFiscalYearFileKind];

export const TAX_NOTICE_NO_MAX_LENGTH = 50;
export const FISCAL_YEAR_MIN = 1000;
export const FISCAL_YEAR_MAX = 9999;

/** QT-13 d: the first year of a company runs from 90 days to less than 15 months. */
export const FIRST_FISCAL_YEAR_MIN_DAYS = 90;
export const FIRST_FISCAL_YEAR_MAX_MONTHS = 15;
export const FISCAL_YEAR_MONTHS = 12;

export interface IFiscalYearFile {
  id: string;
  fileName: string;
  sizeBytes: number;
}

export interface IFiscalYearView {
  id: string;
  year: number;
  startDate: string;
  endDate: string;
  status: ELockStatus;
  periodCount: number;
  lockedPeriodCount: number;
  taxNoticeNo: string | null;
  taxNoticeDate: string | null;
  taxNoticeFile: IFiscalYearFile | null;
  /** Ngày phát hành báo cáo tài chính năm (QT-87). */
  fsIssuedOn: string | null;
  fsFile: IFiscalYearFile | null;
  /** The company's first year: the only one with "Kỳ đầu tiên dùng Finny". */
  isFirstYear: boolean;
  /** First day of the first period kept on Finny, for the first year only. */
  firstPeriodStart: string | null;
  /**
   * QT-15 c: a period of the year was locked or reopened once, or `hasEntries`, so year and dates
   * no longer change.
   */
  areDatesLocked: boolean;
  /** QT-14.1 e: for the same reasons, the first period kept on Finny no longer changes. */
  isFirstPeriodLocked: boolean;
  /**
   * The books have an entry of the year, a draft or a cancelled one too: the reason the form tells
   * for the two locks above, before a period once locked (issue #16).
   */
  hasEntries: boolean;
  updatedAt: string;
}

export interface IAccountingPeriodView {
  id: string;
  number: number;
  startDate: string;
  endDate: string;
  status: ELockStatus;
  /** Before the first period kept on Finny: locked from the start, by nobody (QT-14.1 c). */
  isPreLocked: boolean;
  lockedByName: string | null;
  lockedAt: string | null;
}

export interface IFiscalYearListFilter {
  /** Left out: every year. */
  status?: ELockStatus;
}

/** What the "Mở năm tài chính" form opens with (UC 4.3 bước 3, 3a). */
export interface IFiscalYearDefaults {
  isFirstYear: boolean;
  year: number;
  startDate: string;
  endDate: string;
  /** The caller holds the chief accountant role at the working company (QT-14.1 a). */
  canChooseFirstPeriod: boolean;
}

export interface ICreateFiscalYearInput {
  year: number;
  startDate: string;
  endDate: string;
  /** First year only, chief accountant only. Left out: the first period of the year. */
  firstPeriodStart?: string;
  taxNoticeNo?: string | null;
  taxNoticeDate?: string | null;
  /** A file the caller uploaded with `POST /fiscal-years/files` and nothing holds yet. */
  taxNoticeFileId?: string | null;
  fsIssuedOn?: string | null;
  fsFileId?: string | null;
  /** 5d, 5e1: the caller pressed "Mở năm" on the question about an unusual first year. */
  isUnusualFirstYearConfirmed?: boolean;
}

export interface IUpdateFiscalYearInput {
  /** `updatedAt` of the year as the form read it: a year changed since is not overwritten. */
  expectedUpdatedAt: string;
  year?: number;
  startDate?: string;
  endDate?: string;
  firstPeriodStart?: string;
  taxNoticeNo?: string | null;
  taxNoticeDate?: string | null;
  /** `null` takes the file off the year. */
  taxNoticeFileId?: string | null;
  fsIssuedOn?: string | null;
  fsFileId?: string | null;
  isUnusualFirstYearConfirmed?: boolean;
  /**
   * 3c: the reason typed in the send dialog when the filled issue date or the statements file
   * changes. Left out, such a change is refused with `FS_ISSUE_CHANGE_NEEDS_APPROVAL`.
   */
  approvalReason?: string;
  evidenceFileIds?: string[];
}
