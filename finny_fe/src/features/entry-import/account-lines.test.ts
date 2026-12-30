import { EEntryImportAskCode, EEntrySide } from '@finny/shared';

import { NO_ACCOUNT_CHOICES, toAccountInput, withChoice } from './account-choices';
import {
  composeAccountLines,
  countChosenApart,
  listOpenRows,
  listRefusedAccounts,
  withPendingChoices,
} from './account-lines';

import type { ICodedRef, IEntryImportAccountAsk, IEntryImportAskRow } from '@finny/shared';

const { Debit, Credit } = EEntrySide;
const { MisaAccountUnmapped, MisaAccountMissing, AccountUnusable, SameAccount } =
  EEntryImportAskCode;

const ref = (code: string): ICodedRef => ({ id: `a-${code}`, code, name: `Tài khoản ${code}` });

const row = (
  rowNo: number,
  side: EEntrySide = Debit,
  account: ICodedRef | null = null,
): IEntryImportAskRow => ({
  rowNo,
  side,
  documentNumber: 'PC00001',
  amount: 5_000_000,
  account,
});

const ask = (over: Partial<IEntryImportAccountAsk>): IEntryImportAccountAsk => ({
  code: MisaAccountUnmapped,
  accountCode: '6422',
  accountName: 'Chi phí quản lý doanh nghiệp',
  suggestedCode: null,
  account: null,
  rows: [row(2), row(3)],
  isAnswered: false,
  ...over,
});

const bank = {
  misaAccountCode: '1121',
  accountName: 'Tiền Việt Nam',
  account: ref('1121'),
  rows: [row(2, Credit), row(3, Credit)],
};

describe('composeAccountLines', () => {
  it('puts what waits for an account over what the lookup table answers (1426-q1)', () => {
    const lines = composeAccountLines({ asks: [ask({})], matches: [bank] });

    expect(
      lines.map(({ code, place, account, isAnswered }) => [code, place, account, isAnswered]),
    ).toEqual([
      ['6422', { misaAccountCode: '6422' }, null, false],
      ['1121', { misaAccountCode: '1121' }, ref('1121'), true],
    ]);
  });

  it('tells a matched account from one chosen in its place for this import', () => {
    const isFromLookup = (choices = NO_ACCOUNT_CHOICES) =>
      composeAccountLines({ asks: [], matches: [bank] }, choices)[0]?.isFromLookup;
    const chosen = withChoice(NO_ACCOUNT_CHOICES, { misaAccountCode: '1121' }, ref('1111'));

    expect([isFromLookup(), isFromLookup(chosen)]).toEqual([true, false]);
  });

  it('chooses for an account of the file by its own code, and row by row for the two others', () => {
    const lines = composeAccountLines({
      asks: [
        ask({ code: AccountUnusable, accountCode: '112', suggestedCode: '1121' }),
        ask({ code: MisaAccountMissing, accountCode: null, rows: [row(4)] }),
        ask({ code: MisaAccountMissing, accountCode: null, rows: [row(4, Credit)] }),
        ask({ code: SameAccount, accountCode: '1121', rows: [row(5), row(5, Credit)] }),
        ask({ code: SameAccount, accountCode: '1121', rows: [row(6), row(6, Credit)] }),
      ],
      matches: [],
    });

    expect(lines.map(({ place }) => place)).toEqual([
      { accountCode: '112' },
      null,
      null,
      null,
      null,
    ]);
    expect(new Set(lines.map(({ key }) => key)).size).toBe(5);
  });
});

describe('withPendingChoices', () => {
  const [open, matched] = composeAccountLines({ asks: [ask({})], matches: [bank] });
  if (!open || !matched) throw new Error('there are two lines');

  it('shows at once what was chosen for all the rows of a line', () => {
    const choices = withChoice(NO_ACCOUNT_CHOICES, { misaAccountCode: '6422' }, ref('6427'));

    expect(withPendingChoices(open, choices)).toMatchObject({
      account: ref('6427'),
      isAnswered: true,
    });
    expect(withPendingChoices(matched, choices)).toEqual(matched);
  });

  it('waits for the rows no one chose for', () => {
    const one = withChoice(NO_ACCOUNT_CHOICES, { rowNo: 2, side: Debit }, ref('6427'));
    const both = withChoice(one, { rowNo: 3, side: Debit }, ref('6428'));

    const [started, done] = [withPendingChoices(open, one), withPendingChoices(open, both)];

    expect([started.isAnswered, done.isAnswered]).toEqual([false, true]);
    // Of a line without an account for all its rows, those chosen for by themselves are told.
    expect([countChosenApart(started), countChosenApart(done)]).toEqual([1, 2]);
    expect(listOpenRows(started).map(({ rowNo }) => rowNo)).toEqual([3]);
    expect(listOpenRows(done)).toEqual([]);
  });

  it('counts the rows that go elsewhere, until they are put back with the others (1426-q2)', () => {
    const place = { rowNo: 2, side: Credit };
    const apart = withChoice(NO_ACCOUNT_CHOICES, place, ref('1111'));
    expect(countChosenApart(withPendingChoices(matched, apart))).toBe(1);

    // The answer on screen still has it apart.
    const answered = { ...matched, rows: [row(2, Credit, ref('1111')), row(3, Credit)] };
    const back = withChoice(apart, place, null);
    expect(countChosenApart(withPendingChoices(answered, back))).toBe(0);
  });

  it('leaves it to the server whether two sides still have one account', () => {
    const [same] = composeAccountLines({
      asks: [
        ask({
          code: SameAccount,
          accountCode: '1121',
          rows: [row(5, Debit, ref('1121')), row(5, Credit, ref('1121'))],
        }),
      ],
      matches: [],
    });
    if (!same) throw new Error('there is a line');
    const choices = withChoice(NO_ACCOUNT_CHOICES, { rowNo: 5, side: Debit }, ref('3341'));

    const shown = withPendingChoices(same, choices);

    expect(shown.isAnswered).toBe(false);
    expect(shown.rows.map(({ account }) => account?.code)).toEqual(['3341', '1121']);
  });
});

describe('toAccountInput', () => {
  it('sends the last choice of each place, and none of a row put back', () => {
    const places = [
      withChoice(NO_ACCOUNT_CHOICES, { misaAccountCode: '6422' }, ref('6428')),
      { misaAccountCode: '6422' } as const,
    ] as const;
    let choices = withChoice(places[0], places[1], ref('6427'));
    choices = withChoice(choices, { accountCode: '112' }, ref('1121'));
    choices = withChoice(choices, { rowNo: 2, side: Debit }, ref('1111'));
    choices = withChoice(choices, { rowNo: 3, side: Credit }, null);

    expect(toAccountInput(choices)).toEqual({
      misaAccounts: [{ misaAccountCode: '6422', accountId: 'a-6427' }],
      accounts: [{ accountCode: '112', accountId: 'a-1121' }],
      rows: [{ rowNo: 2, side: Debit, accountId: 'a-1111' }],
    });
  });
});

describe('listRefusedAccounts', () => {
  const matchedBy = (account: ICodedRef) =>
    composeAccountLines({ asks: [], matches: [{ ...bank, account }] });

  it('lists what was chosen and is not in the answer, each once', () => {
    const forLine = withChoice(NO_ACCOUNT_CHOICES, { misaAccountCode: '1121' }, ref('1111'));
    const forRow = withChoice(NO_ACCOUNT_CHOICES, { rowNo: 2, side: Credit }, ref('1111'));

    expect(listRefusedAccounts(matchedBy(ref('1111')), forLine)).toEqual([]);
    expect(listRefusedAccounts(matchedBy(ref('1121')), forLine)).toEqual([ref('1111')]);
    // The row goes where the others do: it was chosen in vain, or is what they have already.
    expect(listRefusedAccounts(matchedBy(ref('1121')), forRow)).toEqual([ref('1111')]);
    expect(listRefusedAccounts(matchedBy(ref('1111')), forRow)).toEqual([]);
  });

  it('has nothing to say of a row put back with the others', () => {
    const back = withChoice(NO_ACCOUNT_CHOICES, { rowNo: 2, side: Credit }, null);
    expect(listRefusedAccounts(matchedBy(ref('1121')), back)).toEqual([]);
  });
});
