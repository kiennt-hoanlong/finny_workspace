import { nameAtPosting } from './employee-posting-name.rules';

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
