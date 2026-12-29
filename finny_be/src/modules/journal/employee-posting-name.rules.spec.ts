import { findFirstMark, nameAtPosting } from './employee-posting-name.rules';

describe('nameAtPosting (TASK-1419)', () => {
  const changes = [
    { seq: 40, before: 'Nguyễn Văn An' },
    { seq: 20, before: 'Nguyễn Văn A' },
  ];

  it.each([
    ['before the first change', null, 'Nguyễn Văn A'],
    ['between two changes', 20, 'Nguyễn Văn An'],
    ['after the last change', 40, 'Nguyễn Văn Ân'],
  ])('gives the name of a line posted %s', (_when, logSeq, expected) => {
    expect(nameAtPosting(changes, logSeq, 'Nguyễn Văn Ân')).toBe(expected);
  });

  it('gives the name of today to someone never renamed', () => {
    expect(nameAtPosting([], null, 'Trần Thị B')).toBe('Trần Thị B');
  });

  it('still answers once the retention removed the line it points to', () => {
    expect(nameAtPosting([{ seq: 40, before: 'Nguyễn Văn An' }], 20, 'Nguyễn Văn Ân')).toBe(
      'Nguyễn Văn An',
    );
  });
});

describe('findFirstMark (TASK-1419)', () => {
  const lineOf = (employeeId: string | null, employeeNameLogSeq: number | null) => ({
    employeeId,
    employeeNameLogSeq,
  });

  it('takes the oldest mark of that person, whatever the order and the others on the entry', () => {
    const lines = [lineOf('a', 40), lineOf('b', 5), lineOf('a', 20), lineOf(null, null)];

    expect(findFirstMark(lines, 'a')).toEqual({ employeeNameLogSeq: 20 });
  });

  it('counts a line posted before any change of name as the oldest', () => {
    expect(findFirstMark([lineOf('a', 40), lineOf('a', null)], 'a')).toEqual({
      employeeNameLogSeq: null,
    });
  });

  it.each([['c'], [null]])('has none for %s, on no line', (employeeId) => {
    expect(findFirstMark([lineOf('a', 40), lineOf(null, null)], employeeId)).toBeNull();
  });
});
