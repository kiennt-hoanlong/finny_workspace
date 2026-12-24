import { EApiErrorCode } from '@finny/shared';
import { accountCodeOwnedByCompanyError, accountCodeTakenError } from './account-errors';

describe('account errors', () => {
  it('R27: 4b names the code, shared or own (MSG-CHUNG-24)', () => {
    const error = accountCodeTakenError('11211');

    expect(error.code).toBe(EApiErrorCode.AccountCodeTaken);
    expect(error.mentions).toEqual(['11211']);
  });

  it('4b1 names the code and the company that owns it, in that order', () => {
    const error = accountCodeOwnedByCompanyError('13881', 'Hoàn Long');

    expect(error.code).toBe(EApiErrorCode.AccountCodeOwnedByCompany);
    expect(error.mentions).toEqual(['13881', 'Hoàn Long']);
  });
});
