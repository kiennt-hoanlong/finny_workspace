import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { IFieldViolation, IYearViolation } from './fiscal-year.rules';

const conflict = (code: EApiErrorCode, message: string, mentions: string[] = []): AppException =>
  new AppException(HttpStatus.CONFLICT, code, message, { mentions });

/** QT-14.1 a is about who the caller is; every other rule is about the year. */
const statusOf = (code: EApiErrorCode): HttpStatus =>
  code === EApiErrorCode.FirstPeriodChiefAccountantOnly
    ? HttpStatus.FORBIDDEN
    : HttpStatus.CONFLICT;

/** The refusals of FIN-02 UC 4.3. The frontend words each from its code and `mentions`. */
export const fiscalYearRefusal = {
  /** A rule found by `fiscal-year.rules`: 5a of two saves at once, 3a, 3b, QT-14.1 a, QT-93 h. */
  rule: ({ code, mentions }: IYearViolation) =>
    new AppException(statusOf(code), code, 'The fiscal year breaks a rule of FIN-02 UC 4.3', {
      mentions,
    }),
  /**
   * 5a to 5f, 5j, 1a, 1b, 3a, 3b, QT-14.1 a: every field that is wrong in `fieldErrors`, and the
   * first one on top for the frontend that reads one refusal only.
   */
  fields: (violations: readonly [IFieldViolation, ...IFieldViolation[]]) =>
    new AppException(
      HttpStatus.CONFLICT,
      violations[0].code,
      'The fiscal year breaks a rule of FIN-02 UC 4.3',
      { mentions: violations[0].mentions, fieldErrors: [...violations] },
    ),
  /** 5d, 5e1: nothing is saved until the caller confirms the unusual first year. */
  confirmationRequired: () =>
    conflict(
      EApiErrorCode.FirstFiscalYearConfirmationRequired,
      'An unusual first fiscal year has to be confirmed',
    ),
  fileNotAttachable: () =>
    conflict(
      EApiErrorCode.FiscalYearFileNotAttachable,
      'The file is not one the caller uploaded, or a record holds it already',
    ),
  /** QT-93 h (QT-15 c, QT-14.1 e). */
  fieldLocked: () =>
    conflict(EApiErrorCode.FiscalYearFieldLocked, 'The field is locked and cannot be changed'),
  /** 3c: the change of a filled issue date or of its file goes to the CEO with a reason. */
  needsApproval: (year: number) =>
    conflict(
      EApiErrorCode.FsIssueChangeNeedsApproval,
      'The change waits for the CEO: send it with a reason',
      [String(year)],
    ),
  /** 4a (QT-16 a). */
  hasData: (year: number) =>
    conflict(EApiErrorCode.FiscalYearHasData, 'The fiscal year has data', [String(year)]),
  /** 4b (QT-16 c). */
  betweenYears: () =>
    conflict(EApiErrorCode.FiscalYearBetweenYears, 'The fiscal year lies between two others'),
  /** `mentions`: the year, who changed it, their role at the company, when (ISO date-time). */
  changed: (mentions: string[]) =>
    conflict(EApiErrorCode.FiscalYearChanged, 'Someone else changed this fiscal year', mentions),
  /** `mentions`: the year, who deleted it, their role at the company, when (ISO date-time). */
  removed: (mentions: string[]) =>
    conflict(EApiErrorCode.FiscalYearRemoved, 'Someone else deleted this fiscal year', mentions),
} as const;
