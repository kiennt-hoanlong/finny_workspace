import { EApiErrorCode } from '@finny/shared';
import { accountCodeOwnedByCompanyError } from './account-errors';

describe('account errors', () => {
  it('4b1 names the code and the company that owns it, in that order', () => {
    const error = accountCodeOwnedByCompanyError('13881', 'Hoàn Long');

    expect(error.code).toBe(EApiErrorCode.AccountCodeOwnedByCompany);
    expect(error.mentions).toEqual(['13881', 'Hoàn Long']);
  });
});
