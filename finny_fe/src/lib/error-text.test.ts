import { EApiErrorCode } from '@finny/shared';
import { z } from 'zod';

import { createI18n } from '@/i18n';
import { WRITE_ERROR_CASES } from '@/test-utils';

import { ApiContractError } from './api-contract-error';
import { ApiError } from './api-error';
import {
  getErrorTextKey,
  getNoSaveErrorText,
  getWriteErrorText,
  isAnswerLost,
  isConnectionLost,
  isUndoneWrite,
} from './error-text';
import { NetworkError } from './network-error';

const apiError = (status: number, code?: EApiErrorCode): ApiError =>
  new ApiError(status, 'English text for logs', code ? { code } : null);

const movedError = (): ApiError => {
  const error = apiError(409, EApiErrorCode.WorkingCompanyChanged);
  error.noteKnownMove();
  return error;
};

const contractError = (): ApiContractError => {
  const parsed = z.object({ id: z.number() }).safeParse({});
  if (parsed.success) throw new Error('the sample must not match the schema');
  return new ApiContractError(parsed.error);
};

describe('getErrorTextKey', () => {
  it.each([
    ['a request this app gave up on', new DOMException('too long', 'TimeoutError')],
    ["a 504 from this app's server, which gave up on the backend", apiError(504)],
  ])('warns that the action may have gone through after %s', (_case, error) => {
    expect(getErrorTextKey(error)).toBe('error.timeout');
  });

  it('says the server could not be reached when fetch got no response at all', () => {
    expect(getErrorTextKey(new NetworkError())).toBe('error.network');
  });

  it.each([
    ['a rate limit', apiError(429), 'error.rateLimited'],
    ['a refusal', apiError(403), 'error.forbidden'],
    ['a backend that is down', apiError(502), 'error.unavailable'],
    ['a backend that is restarting', apiError(503), 'error.unavailable'],
    ['a missing permission', apiError(403, EApiErrorCode.PermissionDenied), 'error.forbidden'],
    [
      'a write at an inactive company',
      apiError(403, EApiErrorCode.CompanyInactive),
      'error.companyInactive',
    ],
    [
      'a write prepared in another working company (3b)',
      apiError(409, EApiErrorCode.WorkingCompanyChanged),
      'error.workingCompanyChanged',
    ],
    [
      'the same, once it is known where the session went (3b)',
      movedError(),
      'error.workingCompanyMoved',
    ],
    [
      'a change the audit log could not record (FIN-21 6a)',
      apiError(500, EApiErrorCode.AuditLogWriteFailed),
      'error.auditLogWriteFailed',
    ],
    [
      'the same change, made by someone else first (MSG-CHUNG-04)',
      apiError(409, EApiErrorCode.DoneBySomeoneElse),
      'error.doneBySomeoneElse',
    ],
    [
      'a journal entry someone saved after the page read it',
      apiError(409, EApiErrorCode.JournalEntryStale),
      'error.changedSinceRead',
    ],
    [
      'books another action is writing to',
      apiError(409, EApiErrorCode.LedgerBusy),
      'error.ledgerBusy',
    ],
  ])('has words for %s', (_case, error, key) => {
    expect(getErrorTextKey(error)).toBe(key);
  });

  it.each([
    ['a business rule the feature did not map', apiError(409, EApiErrorCode.EmailTaken)],
    ['a server error', apiError(500)],
    ['a response of the wrong shape', contractError()],
    ['a bug of this app', new TypeError("Cannot read properties of undefined (reading 'name')")],
    ['a request the caller cancelled', new DOMException('cancelled', 'AbortError')],
    ['something that is not an error', 'oops'],
  ])('falls back to the general message for %s', (_case, error) => {
    expect(getErrorTextKey(error)).toBe('error.unexpected');
  });
});

describe('isConnectionLost', () => {
  it.each([
    ['no answer at all', new NetworkError(), true],
    ['a backend that could not be reached', apiError(502), true],
    ['a server error', apiError(500), false],
    ['a bug of this app', new TypeError('x is not a function'), false],
  ])('%s', (_case, error, isLost) => {
    expect(isConnectionLost(error)).toBe(isLost);
  });
});

describe('isAnswerLost', () => {
  it.each([
    ['no answer at all', new NetworkError(), true],
    ['a backend that could not be reached', apiError(502), true],
    ['a request this app gave up on', new DOMException('too long', 'TimeoutError'), true],
    ["a 504 from this app's server", apiError(504), true],
    ['a server error, which undid the write', apiError(500), false],
    ['a refusal', apiError(409, EApiErrorCode.DoneBySomeoneElse), false],
  ])('%s', (_case, error, isLost) => {
    expect(isAnswerLost(error)).toBe(isLost);
  });
});

describe('isUndoneWrite (MSG-CHUNG-36)', () => {
  it.each([
    ['a server error', apiError(500), true],
    ['a log that could not be written', apiError(500, EApiErrorCode.AuditLogWriteFailed), false],
    ['a backend that could not be reached', apiError(502), false],
    ['a request that may have gone through', apiError(504), false],
    ['a refusal nothing maps', apiError(409, EApiErrorCode.EmailTaken), false],
    ['a bug of this app', new TypeError('x is not a function'), false],
  ])('%s', (_case, error, isUndone) => {
    expect(isUndoneWrite(error)).toBe(isUndone);
  });
});

describe('getWriteErrorText (FIN-02 2.3)', () => {
  const tCommon = createI18n('vi').getFixedT('vi', 'common');

  it.each(WRITE_ERROR_CASES)('says %s', (_case, error, sentence) => {
    expect(getWriteErrorText(error, tCommon)).toBe(sentence);
  });

  it.each([
    ['a backend that could not be reached', apiError(502), 'error.notSaved'],
    [
      'a rule that gave no number yet',
      apiError(409, EApiErrorCode.NumberingRuleNotLocked),
      'error.doneBySomeoneElse',
    ],
    ['a missing permission', apiError(403), 'error.forbidden'],
    ['a request that may have gone through', apiError(504), 'error.timeout'],
  ] as const)('says %s', (_case, error, key) => {
    expect(getWriteErrorText(error, tCommon)).toBe(tCommon(key));
  });
});

describe('getNoSaveErrorText', () => {
  const tCommon = createI18n('vi').getFixedT('vi', 'common');
  const textOf = (error: unknown) => getNoSaveErrorText(error, tCommon, () => 'of the feature');

  it('never says that data was not saved when the connection is lost', () => {
    expect(textOf(new NetworkError())).toBe(tCommon('error.network'));
    expect(textOf(apiError(502))).toBe(tCommon('error.unavailable'));
  });

  it('leaves any other failure to the feature', () => {
    expect(textOf(apiError(500))).toBe('of the feature');
  });
});
