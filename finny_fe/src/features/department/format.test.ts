import { EApiErrorCode } from '@finny/shared';

import { ApiError } from '@/lib';

import { getDepartmentRefusalText } from './format';

const refusal = (code: EApiErrorCode, mentions: string[] = []): ApiError =>
  new ApiError(409, 'refused', { code, mentions });

describe('getDepartmentRefusalText', () => {
  it('names the inactive parent of 5b', () => {
    expect(
      getDepartmentRefusalText(refusal(EApiErrorCode.DepartmentParentInactive, ['PT'])),
    ).toEqual({ key: 'refusal.parentInactive', ns: 'department', parent: 'PT' });
  });

  it('leaves a failure no rule explains to the common sentences', () => {
    expect(getDepartmentRefusalText(new ApiError(503, 'down', null))).toEqual({
      key: 'error.unavailable',
      ns: 'common',
      parent: '',
    });
  });
});
