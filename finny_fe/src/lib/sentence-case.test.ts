import { toInSentence, toOwnSentence } from './sentence-case';

describe('sentence case', () => {
  it('writes the first letter as the place of the words asks, Đ too', () => {
    expect(toInSentence('Đối tác DT001 không dùng được')).toBe('đối tác DT001 không dùng được');
    expect(toOwnSentence('đối tác DT001 không dùng được')).toBe('Đối tác DT001 không dùng được');
  });

  it('leaves the other letters, and an empty text, as they are', () => {
    expect(toInSentence('Tài khoản 6427 của MDR')).toBe('tài khoản 6427 của MDR');
    expect([toInSentence(''), toOwnSentence('')]).toEqual(['', '']);
  });
});
