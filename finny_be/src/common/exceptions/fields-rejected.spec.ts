import { EApiErrorCode } from '@finny/shared';
import { findRequiredTextErrors } from './fields-rejected';

describe('findRequiredTextErrors', () => {
  it.each([undefined, '', '   '])('asks for a text left blank (%j)', (text) => {
    expect(findRequiredTextErrors('reason', text, 10)).toEqual([
      { field: 'reason', code: EApiErrorCode.FieldRequired, mentions: [] },
    ]);
  });

  it('takes a text up to the limit, the spaces around it left out', () => {
    expect(findRequiredTextErrors('reason', `  ${'a'.repeat(10)}  `, 10)).toEqual([]);
  });

  it('refuses a longer one, and quotes the limit', () => {
    expect(findRequiredTextErrors('reason', 'a'.repeat(11), 10)).toEqual([
      { field: 'reason', code: EApiErrorCode.FieldTooLong, mentions: ['10'] },
    ]);
  });

  it('counts a letter outside the basic plane once, as the column does', () => {
    expect(findRequiredTextErrors('reason', '😀'.repeat(10), 10)).toEqual([]);
  });
});
