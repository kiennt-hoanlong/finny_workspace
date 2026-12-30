import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

/**
 * The refusals of routes 6.2 to 6.5 (api-catalogue section 4, G6). A locked period is
 * `journalEntryErrors.periodLocked`, as everywhere in the books.
 */
export const cashFlowLineErrors = {
  /** Also for a line of another company. Gone: an amendment of its entry built the lines again. */
  notFound: (): AppException =>
    new AppException(
      HttpStatus.NOT_FOUND,
      EApiErrorCode.CashFlowLineNotFound,
      'No such cash line at the working company',
    ),

  /** UC 4.14, 4c. `mentions`: the number of the entry, who, their role or '', when. */
  stale: (mentions: string[] = []): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.CashFlowLineStale,
      'The cash line was changed by someone else since it was read',
      { mentions },
    ),

  /** MSG-CHUNG-03. `mentions`: the number of the entry, when. */
  changedByYou: (mentions: string[]): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.CashFlowLineChangedByYou,
      'The caller changed the cash line elsewhere since it was read',
      { mentions },
    ),

  entryNotPosted: (): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.CashFlowEntryNotPosted,
      'The entry of the cash line is not posted, or was cancelled',
    ),

  /** M-18: the indicators of a reversal are those of its original, changed there. */
  entryIsReversal: (): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.CashFlowEntryIsReversal,
      'A reversal follows its original: change the indicator there',
    ),

  /** UC 4.14, 4b. */
  indicatorIsTotal: (code: string): AppException =>
    new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      EApiErrorCode.CashFlowIndicatorIsTotal,
      'The indicator chosen adds other lines of B03 up',
      { mentions: [code] },
    ),

  /** UC 4.14, 4a. `mentions`: what the parts add up to, then the amount of the line (chốt 6b A12). */
  splitMismatch: (partsTotal: number, lineAmount: number): AppException =>
    new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      EApiErrorCode.CashFlowSplitMismatch,
      'The parts do not add up to the amount of the cash line',
      { mentions: [String(partsTotal), String(lineAmount)] },
    ),
};
