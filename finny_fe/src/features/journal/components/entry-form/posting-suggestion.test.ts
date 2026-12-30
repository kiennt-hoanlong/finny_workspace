import { EEntrySide, EJournalEntryInputMode } from '@finny/shared';

import { EMPTY_ENTRY_LINE, EMPTY_ENTRY_PAIR } from '../../form-schemas';
import { getSuggestionQuery, keepPairPartner, placeAccounts } from './posting-suggestion';

const PARTNER = { id: 'p-1', code: 'DT00150', name: 'Công ty An Phát' };

const withPartner = (partner: typeof PARTNER | null) => ({
  inputMode: EJournalEntryInputMode.Line,
  lines: [EMPTY_ENTRY_LINE, { ...EMPTY_ENTRY_LINE, partner }],
  pairs: [],
});

describe('what the posting suggestions are asked from (UC 4.3)', () => {
  it('asks with a description that has words, and with the first partner of the rows', () => {
    expect(getSuggestionQuery('Thuê văn phòng 01/2027', withPartner(null))).toEqual({
      description: 'Thuê văn phòng 01/2027',
    });
    expect(getSuggestionQuery('', withPartner(PARTNER))).toEqual({ partnerId: 'p-1' });
  });

  it('leaves out a description of digits alone, which the backend refuses', () => {
    expect(getSuggestionQuery('2027 01', withPartner(null))).toBeNull();
    expect(getSuggestionQuery('2027 01', withPartner(PARTNER))).toEqual({ partnerId: 'p-1' });
  });

  it('asks nothing of an empty form', () => {
    expect(getSuggestionQuery('', withPartner(null))).toBeNull();
  });
});

describe('the rows the accounts of a suggestion go to (UC 4.3 bước 4)', () => {
  const EMPTY = EMPTY_ENTRY_LINE;
  const WAITING = { ...EMPTY_ENTRY_LINE, partner: PARTNER };
  const TAKEN = { ...EMPTY_ENTRY_LINE, account: { id: 'a-133', code: '133', name: 'Thuế GTGT' } };
  const RENT = { side: EEntrySide.Debit, tracksPartner: false };
  const PAYABLE = { side: EEntrySide.Credit, tracksPartner: true };
  const DEBT_PAID = { side: EEntrySide.Debit, tracksPartner: true };
  const BANK = { side: EEntrySide.Credit, tracksPartner: false };

  it.each([
    ['in order, the rows with an account left alone', [TAKEN, EMPTY], [1, 2]],
    ['the row of a partner to the account that tracks one', [WAITING, EMPTY], [1, 0]],
    ['the next row to a partner when it is the only row', [WAITING], [1, 0]],
    ['the first row of two of a partner', [WAITING, WAITING], [1, 0]],
    [
      'not to turn the amount typed for the partner around',
      [{ ...WAITING, debit: 30_000_000 }, EMPTY],
      [0, 1],
    ],
    ['the side typed for the partner', [EMPTY, { ...WAITING, credit: 30_000_000 }], [0, 1]],
  ])('are %s', (_what, lines, rows) => {
    expect(placeAccounts([RENT, PAYABLE], lines)).toEqual(rows);
  });

  it('are in order where no account of the suggestion tracks a partner', () => {
    expect(placeAccounts([RENT, BANK], [WAITING, EMPTY])).toEqual([0, 1]);
  });

  it.each([
    [
      'the partner of the line goes with the other account',
      [{ ...WAITING, credit: 30_000_000 }, EMPTY],
      [1, 0],
    ],
    ['no partner is chosen', [{ ...EMPTY, credit: 30_000_000 }, EMPTY], [1, 0]],
    [
      'both amounts are typed, "Có" first',
      [
        { ...EMPTY, credit: 5 },
        { ...EMPTY, debit: 5 },
      ],
      [1, 0],
    ],
    ['no other line is left', [{ ...EMPTY, credit: 30_000_000 }], [1, 0]],
    [
      'every line has an amount on the other side',
      [
        { ...EMPTY, debit: 5 },
        { ...EMPTY, debit: 7 },
      ],
      [0, 2],
    ],
  ])('never turn a typed amount around when %s', (_what, lines, rows) => {
    expect(placeAccounts([DEBT_PAID, BANK], lines)).toEqual(rows);
  });
});

describe('the partner of a pair a suggestion fills in', () => {
  const OTHER = { ...PARTNER, id: 'p-2' };
  const pairOf = (debit: typeof PARTNER | null, credit: typeof PARTNER | null) => ({
    debit: { ...EMPTY_ENTRY_PAIR.debit, partner: debit },
    credit: { ...EMPTY_ENTRY_PAIR.credit, partner: credit },
  });

  it.each([
    ['goes to the side that tracks one', pairOf(PARTNER, null), pairOf(PARTNER, PARTNER)],
    ['does not replace the one chosen there', pairOf(PARTNER, OTHER), pairOf(PARTNER, OTHER)],
  ])('%s', (_what, pair, kept) => {
    expect(keepPairPartner(pair, { debit: false, credit: true })).toEqual(kept);
  });

  it('stays on its side where both or neither track one', () => {
    const pair = pairOf(PARTNER, null);

    expect(keepPairPartner(pair, { debit: true, credit: true })).toEqual(pair);
    expect(keepPairPartner(pair, { debit: false, credit: false })).toEqual(pair);
  });
});
