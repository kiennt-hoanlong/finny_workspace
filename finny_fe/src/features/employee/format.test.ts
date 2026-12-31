import { EApiErrorCode, EEmployeeWarning } from '@finny/shared';
import { describe, expect, it } from 'vitest';

import { ApiError } from '@/lib';

import { readFieldMessages, readWarning } from './format';

const apiError = (status: number, body: Record<string, unknown>): ApiError =>
  new ApiError(status, 'refused', body);

describe('readFieldMessages', () => {
  it('turns every rejected field into its sentence key and what it names', () => {
    const error = apiError(400, {
      code: EApiErrorCode.FieldsRejected,
      fieldErrors: [
        { field: 'code', code: EApiErrorCode.EmployeeCodeTaken, mentions: [] },
        { field: 'citizenId', code: EApiErrorCode.EmployeeNumberTaken, mentions: ['NV012'] },
      ],
    });

    expect(readFieldMessages(error)).toEqual([
      { field: 'code', key: 'error.EMPLOYEE_CODE_TAKEN', mentions: [] },
      { field: 'citizenId', key: 'error.EMPLOYEE_NUMBER_TAKEN', mentions: ['NV012'] },
    ]);
  });

  it('gives the day a sentence names as dd/mm/yyyy, and leaves other mentions (R124)', () => {
    const error = apiError(400, {
      code: EApiErrorCode.FieldsRejected,
      fieldErrors: [
        {
          field: 'userId',
          code: EApiErrorCode.EmployeeLinkHasResignation,
          mentions: ['2027-01-07'],
        },
        {
          field: 'date',
          code: EApiErrorCode.RehireNotAfterResignation,
          mentions: ['2027-01-20'],
        },
        { field: 'code', code: EApiErrorCode.EmployeeCodeTaken, mentions: ['2027-01-20', 'HL'] },
      ],
    });

    expect(readFieldMessages(error).map(({ mentions }) => mentions)).toEqual([
      ['07/01/2027'],
      ['20/01/2027'],
      ['2027-01-20', 'HL'],
    ]);
  });

  it('has nothing for another failure', () => {
    expect(readFieldMessages(new Error('offline'))).toEqual([]);
  });
});

describe('readWarning', () => {
  it('reads a warning to accept and what it names (N1c)', () => {
    const error = apiError(409, {
      code: EApiErrorCode.ResignationDateFar,
      mentions: ['2027-01-20'],
    });

    expect(readWarning(error)).toEqual({
      code: EEmployeeWarning.ResignationDateFar,
      mentions: ['2027-01-20'],
      details: [],
    });
  });

  it('reads no warning from a refusal', () => {
    expect(readWarning(apiError(409, { code: EApiErrorCode.EmployeeStateChanged }))).toBeNull();
  });
});
