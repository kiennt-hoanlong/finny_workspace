import {
  EApiErrorCode,
  EEmployeeStatus,
  EMPLOYEE_CODE_PATTERN,
  EMPLOYEE_DATE_MIN_YEAR,
  FINNY_ADOPTION_DATE,
  IApiFieldError,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fieldError } from '../../common/exceptions/fields-rejected';
import { checkEmployeeFields, IEmployeeFieldsInput } from './employee.rules';

/** The form of a prior leaver: no account and no payroll account (QT-43.8 a). */
export interface IPriorLeaverFieldsInput extends Omit<
  IEmployeeFieldsInput,
  'userId' | 'payrollAccount'
> {
  resignationDate: string | null;
}

/**
 * 5a, 5k, 5l: a last working day from 2000 to the day before the group started to use Finny. From
 * that day on the answer is always 5l, however far the year is.
 */
const checkLastWorkingDay = (date: string | null): IApiFieldError[] => {
  const refuse = (code: EApiErrorCode): IApiFieldError[] => [fieldError('resignationDate', code)];
  if (!date) {
    return refuse(EApiErrorCode.FieldRequired);
  }
  if (date >= FINNY_ADOPTION_DATE) {
    return refuse(EApiErrorCode.PriorLeaverDateTooLate);
  }
  return Number(date.slice(0, 4)) < EMPLOYEE_DATE_MIN_YEAR
    ? refuse(EApiErrorCode.EmployeeDateYearInvalid)
    : [];
};

/** N1a: the last working day is not before the hire date. A date already refused is not compared. */
const checkDateOrder = (
  { hireDate, resignationDate }: IPriorLeaverFieldsInput,
  refused: IApiFieldError[],
): IApiFieldError[] =>
  hireDate &&
  resignationDate &&
  resignationDate < hireDate &&
  !refused.some(({ field }) => field === 'hireDate' || field === 'resignationDate')
    ? [fieldError('resignationDate', EApiErrorCode.ResignationBeforeHire)]
    : [];

/** 5b: the characters a code box takes; a blank code is a missing field (5a). */
const checkCodeCharacters = (code: string): IApiFieldError[] =>
  !code || EMPLOYEE_CODE_PATTERN.test(code)
    ? []
    : [fieldError('code', EApiErrorCode.EmployeeCodeInvalid)];

/**
 * The record of someone who left before the group used Finny (UC 4.8, QT-43.8), every broken field
 * at once: 5a without the citizen id, 5b, 5g when a number is filled in, 5k, 5l and N1a.
 */
export const checkPriorLeaverFields = (
  input: IPriorLeaverFieldsInput,
  today: string,
): IApiFieldError[] => {
  const errors = [
    ...checkEmployeeFields({ ...input, userId: null, payrollAccount: null }, () => true, today, {
      isCitizenIdRequired: false,
    }),
    ...checkCodeCharacters(input.code),
    ...checkLastWorkingDay(input.resignationDate),
  ];
  return [...errors, ...checkDateOrder(input, errors)];
};

/**
 * QT-43.8 d, g: a record added as a prior leaver goes without the citizen id, and without an
 * account, while it stays resigned. Its mark goes when it works again, so a later resignation is an
 * ordinary one.
 */
export const RESIGNED_PRIOR_LEAVER_WHERE = {
  isPriorLeaver: true,
  status: EEmployeeStatus.Resigned,
} as const satisfies Prisma.EmployeeWhereInput;

export const isResignedPriorLeaver = (record: {
  isPriorLeaver: boolean;
  status: string;
}): boolean => record.isPriorLeaver && record.status === EEmployeeStatus.Resigned;

/** What the audit line of a return to work says of the mark, when the record carried it (QT-43.8 g). */
export const composeClearedMark = (
  isCleared: boolean,
): { before: Record<string, string>; after: Record<string, string> } =>
  isCleared
    ? { before: { isPriorLeaver: 'true' }, after: { isPriorLeaver: 'false' } }
    : { before: {}, after: {} };
