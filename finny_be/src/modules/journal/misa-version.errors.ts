import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

const conflict = (code: EApiErrorCode, message: string, mentions?: string[]): AppException =>
  new AppException(HttpStatus.CONFLICT, code, message, { mentions });

/** The refusals of the MISA version of the books (UC 4.18 to 4.20). */
export const misaVersionErrors = {
  /** 4.18 2a: its original was cancelled, so the entry left that version. */
  notFound: (entryNumber: string): AppException =>
    new AppException(
      HttpStatus.NOT_FOUND,
      EApiErrorCode.MisaEntryNotFound,
      'The entry is not in the MISA version',
      { mentions: [entryNumber] },
    ),

  /**
   * 4.18 4d, 4.19 4a, 4.20 3b. `actor`: who, their role at the company, when
   * (`describeChangeActor`).
   */
  changed: (entryNumber: string, actor: [string, string, string]): AppException =>
    conflict(EApiErrorCode.MisaEntryChanged, 'The entry changed since it was read', [
      entryNumber,
      ...actor,
    ]),

  changedByYou: (entryNumber: string, at: Date): AppException =>
    conflict(EApiErrorCode.MisaEntryChangedByYou, 'The caller changed the entry since', [
      entryNumber,
      at.toISOString(),
    ]),

  /** 4.20 3c, and an entry of 4.19 closed since the list was read (MSG-CHUNG-04). */
  handled: (): AppException =>
    conflict(EApiErrorCode.MisaEntryHandled, 'This was done to the entry already'),

  /** 4.18 bước 2, 4.19 3b: with the label "Version gốc đã đổi, kiểm lại", UC 4.20 goes first. */
  needsReview: (entryNumber: string): AppException =>
    conflict(
      EApiErrorCode.MisaEntryNeedsReview,
      'The original changed after the entry was edited: choose its content first',
      [entryNumber],
    ),

  /** 4.19 3a. */
  nothingToClose: (): AppException =>
    new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      EApiErrorCode.MisaClosingNothingToClose,
      'Every entry was left open: there is nothing to close',
    ),
};
