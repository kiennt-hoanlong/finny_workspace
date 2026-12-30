import { EApiErrorCode } from '@finny/shared';
import { findRequiredTextErrors, limitText, requireText } from './fields-rejected';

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

describe('requireText', () => {
  it('answers the text without the spaces around it', () => {
    expect(requireText('reason', `  ${'a'.repeat(10)}  `, 10)).toBe('a'.repeat(10));
  });

  const refusalOf = (text: string | undefined): unknown => {
    try {
      return requireText('reason', text, 10);
    } catch (error) {
      return error;
    }
  };

  it.each([
    [undefined, EApiErrorCode.FieldRequired, []],
    ['   ', EApiErrorCode.FieldRequired, []],
    ['a'.repeat(11), EApiErrorCode.FieldTooLong, ['10']],
  ])('refuses %j at its field', (text, code, mentions) => {
    expect(refusalOf(text)).toMatchObject({
      code: EApiErrorCode.FieldsRejected,
      fieldErrors: [{ field: 'reason', code, mentions }],
    });
  });
});

describe('limitText', () => {
  it.each([null, '', 'a'.repeat(10), '😀'.repeat(10)])('answers %j as it is', (text) => {
    expect(limitText('reason', text, 10)).toBe(text);
  });

  it('refuses a longer text at its field, and quotes the limit', () => {
    let refusal: unknown;
    try {
      limitText('reason', 'a'.repeat(11), 10);
    } catch (error) {
      refusal = error;
    }

    expect(refusal).toMatchObject({
      code: EApiErrorCode.FieldsRejected,
      fieldErrors: [{ field: 'reason', code: EApiErrorCode.FieldTooLong, mentions: ['10'] }],
    });
  });
});
