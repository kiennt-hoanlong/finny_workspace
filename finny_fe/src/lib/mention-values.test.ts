import { EApiErrorCode } from '@finny/shared';

import { ApiError } from './api-error';
import { pickMentionValues } from './mention-values';

describe('pickMentionValues', () => {
  it('names each value in the order of the mentions, empty when one is missing', () => {
    const error = new ApiError(409, 'refused', {
      code: EApiErrorCode.CurrencyUsedByActiveCashSource,
      mentions: ['USD'],
    });
    expect(pickMentionValues(error, ['code', 'source'])).toEqual({ code: 'USD', source: '' });
  });
});
