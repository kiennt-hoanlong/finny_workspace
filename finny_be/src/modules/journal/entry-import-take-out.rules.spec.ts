import { EJournalEntryStatus, EMergedRowsState } from '@finny/shared';
import {
  composeImportTakeOut,
  findMergedRowsState,
  ITakeOutLine,
} from './entry-import-take-out.rules';

const IMPORT = 'ei-2';

/** A line of a draft in pairs; `of`: the import whose file it came from. */
const line = (
  lineNo: number,
  accountCode: string,
  amounts: Partial<Pick<ITakeOutLine, 'debit' | 'credit'>>,
  of: string | null = null,
): ITakeOutLine => ({
  id: `l-${lineNo}`,
  lineNo,
  pairNo: Math.ceil(lineNo / 2),
  accountCode,
  debit: 0,
  credit: 0,
  contraAccountText: '',
  entryImportId: of,
  entryImportRow: of === null ? null : Math.ceil(lineNo / 2),
  ...amounts,
});

/** Nợ 331 / Có 1121 of the draft, then Nợ 6427 / Có 1121 of the file. */
const DRAFT: ITakeOutLine[] = [
  { ...line(1, '331', { debit: 5_000_000 }), contraAccountText: '1121' },
  { ...line(2, '1121', { credit: 5_000_000 }), contraAccountText: '331' },
  { ...line(3, '6427', { debit: 2_000_000 }, IMPORT), contraAccountText: '1121' },
  { ...line(4, '1121', { credit: 2_000_000 }, IMPORT), contraAccountText: '6427' },
];

describe('composeImportTakeOut', () => {
  it('takes the pairs of the file out, and nothing else changes', () => {
    const takeOut = composeImportTakeOut(DRAFT, IMPORT);

    expect(takeOut?.removedIds).toEqual(['l-3', 'l-4']);
    expect(takeOut?.totalAmount.toNumber()).toBe(5_000_000);
    expect(takeOut?.changed).toEqual([]);
  });

  it('closes the gap the pairs leave between those of the draft', () => {
    const typedSince = [
      { ...line(5, '642', { debit: 1_000_000 }), contraAccountText: '1111' },
      { ...line(6, '1111', { credit: 1_000_000 }), contraAccountText: '642' },
    ];

    const takeOut = composeImportTakeOut([...DRAFT, ...typedSince], IMPORT);

    expect(takeOut?.totalAmount.toNumber()).toBe(6_000_000);
    expect(takeOut?.changed).toEqual([
      { id: 'l-5', lineNo: 3, pairNo: 2, contraAccountText: '1111' },
      { id: 'l-6', lineNo: 4, pairNo: 2, contraAccountText: '642' },
    ]);
  });

  it('keeps the contra accounts of a draft typed line by line, which the rows never answered', () => {
    const lines = DRAFT.map((each) => ({ ...each, pairNo: null }));

    expect(composeImportTakeOut(lines, IMPORT)?.changed).toEqual([]);
  });

  it('works them out again when the rows had come to answer its lines', () => {
    // One line left of each of two rows: the others were deleted in Finny.
    const lines = DRAFT.map((each, index) => ({
      ...each,
      pairNo: null,
      entryImportRow: each.entryImportId === null ? null : index,
      contraAccountText: each.debit > 0 ? '1121' : '331, 6427',
    }));

    expect(composeImportTakeOut(lines, IMPORT)?.changed).toEqual([
      { id: 'l-2', lineNo: 2, pairNo: null, contraAccountText: '331' },
    ]);
  });

  it.each([
    ['would not balance', [{ ...DRAFT[0], debit: 7_000_000 }, DRAFT[1], DRAFT[2]]],
    ['would have no line left', DRAFT.slice(2)],
  ])('leaves the rows in a draft that %s without them (d11 b)', (_case, lines) => {
    expect(composeImportTakeOut(lines as ITakeOutLine[], IMPORT)).toBeNull();
  });
});

describe('findMergedRowsState', () => {
  const { Draft, Posted, Cancelled } = EJournalEntryStatus;

  it.each([
    ['a draft that can do without them', Draft, DRAFT, EMergedRowsState.Removable],
    ['a draft that cannot', Draft, DRAFT.slice(2), EMergedRowsState.Kept],
    ['an entry posted since', Posted, DRAFT, EMergedRowsState.Kept],
    ['an entry posted, then cancelled', Cancelled, DRAFT, EMergedRowsState.Kept],
    [
      'an entry that has none of them any more',
      Draft,
      DRAFT.slice(0, 2),
      EMergedRowsState.TakenOut,
    ],
  ])('tells what becomes of the rows in %s', (_case, status, lines, state) => {
    expect(findMergedRowsState({ status, lines }, IMPORT)).toBe(state);
  });
});
