import { EApiErrorCode, IPeriodLockCondition } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { IPeriodRefusal } from './period-lock.rules';

const conflict = (code: EApiErrorCode, message: string, mentions: string[]): AppException =>
  new AppException(HttpStatus.CONFLICT, code, message, { mentions });

/** The refusals of FIN-02 UC 4.4, each read by the frontend from its code. */
export const periodLockRefusal = {
  alreadyLocked: (period: string) =>
    conflict(EApiErrorCode.PeriodAlreadyLocked, 'The period is locked already', [period]),
  conditionsUnmet: (conditions: IPeriodLockCondition[]) =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.PeriodLockConditionsUnmet,
      'A condition to lock the period is not met',
      { details: conditions },
    ),
  expiresReopen: (previous: string, period: string) =>
    conflict(
      EApiErrorCode.PeriodLockExpiresReopen,
      'Locking would make the reopen request of the previous period expire',
      [previous, period],
    ),
  notLocked: (period: string) =>
    conflict(EApiErrorCode.PeriodNotLocked, 'The period is open', [period]),
  preLocked: (period: string, firstPeriod: string) =>
    conflict(EApiErrorCode.PeriodPreLocked, 'The period lies before the first one kept on Finny', [
      period,
      firstPeriod,
    ]),
  reopenReasonRequired: () =>
    new AppException(
      HttpStatus.BAD_REQUEST,
      EApiErrorCode.PeriodReopenReasonRequired,
      'A reason is required to reopen the period',
    ),
  reasonTooLong: () =>
    new AppException(
      HttpStatus.BAD_REQUEST,
      EApiErrorCode.PeriodLockReasonTooLong,
      'The reason is too long',
    ),
  rule: ({ code, mentions }: IPeriodRefusal) =>
    conflict(code, 'The period cannot be reopened', mentions),
};
