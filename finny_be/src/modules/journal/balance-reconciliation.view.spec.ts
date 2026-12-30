import { EDiscrepancyField, EDiscrepancyStatus } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { mergeLines } from './balance-reconciliation.view';

const { Open, Resolved } = EDiscrepancyStatus;
const { Debit, Credit, Closing } = EDiscrepancyField;

const nightOf = (day: number): Date => new Date(`2027-01-${day}T16:05:00.000Z`);

interface ILine {
  id: string;
  /** Turnovers as they are kept; the ledger has nothing. */
  debit?: number;
  credit?: number;
  mismatchedFields?: string[];
  /** When it was closed; open without it. */
  resolvedAt?: Date;
  note?: string;
  files?: string[];
  foundOn?: number;
}

const lineOf = ({
  id,
  debit = 0,
  credit = 0,
  mismatchedFields = [Credit, Closing],
  resolvedAt,
  note,
  files = [],
  foundOn = 26,
}: ILine) => ({
  id,
  storedDebit: new Prisma.Decimal(debit),
  recomputedDebit: new Prisma.Decimal(0),
  storedCredit: new Prisma.Decimal(credit),
  recomputedCredit: new Prisma.Decimal(0),
  storedClosing: new Prisma.Decimal(debit - credit),
  recomputedClosing: new Prisma.Decimal(0),
  mismatchedFields,
  status: resolvedAt === undefined ? Open : Resolved,
  resolvedAt: resolvedAt ?? null,
  note: note ?? null,
  attachments: files.map((storedFileId) => ({ storedFileId })),
  run: { id: `run-${foundOn}`, startedAt: nightOf(foundOn) },
});

describe('mergeLines (UC 4.13, "Che dòng lương")', () => {
  it('adds up each pair, the closing balances by their side', () => {
    const merged = mergeLines([
      lineOf({ id: 'a', credit: 30 }),
      lineOf({ id: 'b', debit: 12, credit: 2 }),
    ]);

    expect(merged.storedDebit.toNumber()).toBe(12);
    expect(merged.storedCredit.toNumber()).toBe(32);
    // 30 on the credit side, 10 on the debit side.
    expect(merged.storedClosing.toNumber()).toBe(-20);
    expect(merged.recomputedClosing.toNumber()).toBe(0);
  });

  it('has every field that differs in one of them, once', () => {
    const merged = mergeLines([
      lineOf({ id: 'a', mismatchedFields: [Credit, Closing] }),
      lineOf({ id: 'b', mismatchedFields: [Debit, Credit] }),
    ]);

    expect(merged.mismatchedFields.toSorted()).toEqual([Closing, Credit, Debit]);
  });

  it('is open while one of them is, and that one stands for it', () => {
    const closed = lineOf({ id: 'a', resolvedAt: nightOf(28), note: 'Của An' });
    const open = lineOf({ id: 'b' });

    [
      [closed, open],
      [open, closed],
    ].forEach((lines) =>
      expect(mergeLines(lines)).toMatchObject({ id: 'b', status: Open, note: null }),
    );
    expect(mergeLines([open, lineOf({ id: 'c' })]).id).toBe('b');
  });

  it('is closed once all of them are, when the last one was', () => {
    const lines = [
      lineOf({ id: 'a', resolvedAt: nightOf(27) }),
      lineOf({ id: 'b', resolvedAt: nightOf(28) }),
      lineOf({ id: 'c', resolvedAt: nightOf(28) }),
    ];

    expect(mergeLines(lines)).toMatchObject({
      id: 'b',
      status: Resolved,
      resolvedAt: nightOf(28),
    });
  });

  it('has the note and the files that one marking gave them all', () => {
    const marked = { resolvedAt: nightOf(28), note: 'Cộng hai lần khi ghi sổ lại' };

    expect(
      mergeLines([
        lineOf({ id: 'a', ...marked, files: ['f-1', 'f-2'] }),
        lineOf({ id: 'b', ...marked, files: ['f-2', 'f-1'] }),
      ]),
    ).toMatchObject({ note: marked.note, attachments: [{}, {}] });
  });

  it.each([
    ['a note', { note: 'Của An' }, { note: 'Của Bình' }],
    ['a note only one of them has', {}, { note: 'Của Bình' }],
    ['a file', { note: 'Như nhau', files: ['cua-an'] }, { note: 'Như nhau', files: ['cua-binh'] }],
  ])('leaves out %s of one of them, which may say who it is of', (_what, ofAn, ofBinh) => {
    const merged = mergeLines([
      lineOf({ id: 'a', resolvedAt: nightOf(27), ...ofAn }),
      lineOf({ id: 'b', resolvedAt: nightOf(28), ...ofBinh }),
    ]);

    expect(merged).toMatchObject({ id: 'b', status: Resolved, note: null });
    expect(merged.attachments).toEqual([]);
  });

  it('names the last run that found one of them', () => {
    const merged = mergeLines([
      lineOf({ id: 'a', foundOn: 25 }),
      lineOf({ id: 'b', foundOn: 27 }),
      lineOf({ id: 'c', foundOn: 26 }),
    ]);

    expect(merged.id).toBe('a');
    expect(merged.run.id).toBe('run-27');
  });

  it('leaves a line on its own as it is', () => {
    const line = lineOf({ id: 'a', credit: 30, note: 'Một dòng', resolvedAt: nightOf(28) });

    expect(mergeLines([line])).toEqual(line);
  });
});
