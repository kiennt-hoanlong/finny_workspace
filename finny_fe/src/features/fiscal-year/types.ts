import type { IUpdateFiscalYearInput } from '@finny/shared';

export interface IUpdateFiscalYearVariables {
  id: string;
  input: IUpdateFiscalYearInput;
}

export interface IDeleteFiscalYearVariables {
  id: string;
  /** `updatedAt` of the year as the list read it. */
  expectedUpdatedAt: string;
}

/** The ids of the files of a form once they are uploaded; `null` for a field left empty. */
export interface IFiscalYearFileIds {
  taxNoticeFileId: string | null;
  fsFileId: string | null;
}

/** What "Đổi Năm" fills the two dates from (Bảng 4.3 row 2). */
export interface IFiscalYearDatesBase {
  isFirstYear: boolean;
  year: number;
  startDate: string;
  endDate: string;
}

export interface IMonthlyPeriod {
  number: number;
  startDate: string;
  endDate: string;
}

/** What the form shows read only, and why (UC 4.3 3a, luồng sửa 2 and 3). */
export interface IFiscalYearFormRules {
  /** Only the first year of a company has "Kỳ đầu tiên dùng Finny". */
  isFirstYear: boolean;
  /** QT-14.1 a: the user holds the chief accountant role at the working company. */
  canChooseFirstPeriod: boolean;
  /** QT-15 c: the year and both dates no longer change. */
  areDatesLocked: boolean;
  /** QT-14.1 e. */
  isFirstPeriodLocked: boolean;
  /** The issue date is filled: changing it is a request to the CEO (3c, US-03). */
  isIssueDateLocked: boolean;
  /**
   * The statements are attached: replacing them is a request too (3c). A year with an issue date
   * and no file yet ("Thiếu tệp") still takes its file (issue #13).
   */
  isFsFileLocked: boolean;
  /** The start date "Mở năm tài chính" filled, which its hint explains; `null` on "Sửa". */
  filledStartDate: string | null;
}
