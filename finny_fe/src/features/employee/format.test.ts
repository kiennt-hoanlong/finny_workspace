import {
  EApiErrorCode,
  EEmployeeWarning,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';
import { describe, expect, it } from 'vitest';

import { ApiError } from '@/lib';

import { getHistoryChangeKey, readFieldMessages, readWarning } from './format';

import type { IRecordHistoryEntry } from '@finny/shared';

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
    });
  });

  it('reads no warning from a refusal', () => {
    expect(readWarning(apiError(409, { code: EApiErrorCode.EmployeeChanged }))).toBeNull();
  });
});

describe('getHistoryChangeKey', () => {
  const entry = (change: ERecordHistoryChange, field: ERecordHistoryField | null) =>
    ({ change, field }) as Pick<IRecordHistoryEntry, 'change' | 'field'>;

  it('names a changed field and a change of state', () => {
    expect(
      getHistoryChangeKey(entry(ERecordHistoryChange.Updated, ERecordHistoryField.CitizenId)),
    ).toBe('history.field.CITIZEN_ID');
    expect(getHistoryChangeKey(entry(ERecordHistoryChange.Resigned, null))).toBe(
      'history.change.RESIGNED',
    );
  });
});
