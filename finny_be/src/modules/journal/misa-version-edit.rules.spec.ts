import { Prisma } from '@prisma/client';
import { findKeptEarlyDueLines, putPairsInOrder } from './misa-version-edit.rules';

describe('the edit of an entry in the MISA version (UC 4.18)', () => {
  describe('putPairsInOrder', () => {
    const lineOf = (lineNo: number, pairNo: number | null, account: string, debit: number) => ({
      lineNo,
      pairNo,
      account,
      debit: new Prisma.Decimal(debit),
    });

    it('puts the debit of each pair first, as the form does', () => {
      // Two pairs turned around: each line kept its place, so the credits come first.
      const turned = [
        lineOf(1, 1, '6427', 0),
        lineOf(2, 1, '331', 30),
        lineOf(3, 2, '133', 0),
        lineOf(4, 2, '331', 3),
      ];
      expect(putPairsInOrder(turned)).toEqual([
        lineOf(1, 1, '331', 30),
        lineOf(2, 1, '6427', 0),
        lineOf(3, 2, '331', 3),
        lineOf(4, 2, '133', 0),
      ]);
    });

    it('numbers the pairs from 1, in the order they come, and leaves what it was given', () => {
      const lines = [lineOf(1, 7, '112', 0), lineOf(2, 7, '331', 5), lineOf(3, 2, '111', 1)];
      expect(putPairsInOrder(lines).map(({ lineNo, pairNo }) => [lineNo, pairNo])).toEqual([
        [1, 1],
        [2, 1],
        [3, 2],
      ]);
      expect(lines.map(({ account }) => account)).toEqual(['112', '331', '111']);
    });
  });

  describe('findKeptEarlyDueLines', () => {
    const saved = {
      documentDate: '2027-02-05',
      lines: [
        { id: 'early', dueDate: '2027-01-15' },
        { id: 'late', dueDate: '2027-02-20' },
        { id: 'none', dueDate: null },
      ],
    };
    const find = (id: string | undefined, dueDate: string | null) => [
      ...findKeptEarlyDueLines([{ id, lineNo: 4, dueDate }], saved),
    ];

    it('finds the line that was due before the document date and still is on that day', () => {
      expect(find('early', '2027-01-15')).toEqual([4]);
    });

    it.each([
      ['its due date is another early one', 'early', '2027-01-20'],
      ['it was due after the document date', 'late', '2027-02-20'],
      ['it had no due date', 'none', '2027-01-15'],
      ['it has none', 'none', null],
      ['it is new', undefined, '2027-01-15'],
    ])('leaves out a line when %s', (_when, id, dueDate) => {
      expect(find(id, dueDate)).toEqual([]);
    });

    it('finds none while the entry had no document date', () => {
      expect(
        findKeptEarlyDueLines([{ id: 'early', lineNo: 1, dueDate: '2027-01-15' }], {
          ...saved,
          documentDate: null,
        }).size,
      ).toBe(0);
    });
  });
});
