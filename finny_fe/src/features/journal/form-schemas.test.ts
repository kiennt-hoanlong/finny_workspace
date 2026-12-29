import { EJournalEntryInputMode, EJournalIssueCode } from '@finny/shared';

import {
  EMPTY_ENTRY_LINE,
  EMPTY_ENTRY_PAIR,
  entryFormSchema,
  getNewEntryFormValues,
} from './form-schemas';

import type { TEntryFormValues } from './form-schemas';

const ACCOUNT = { id: 'a-1121', code: '1121', name: 'Tiền gửi' };
const MOST_DONG = 999_999_999_999_999;
const LONGEST = 'a'.repeat(255);

/** What the form refuses to send, by the path of its box. */
const refuse = (patch: Partial<TEntryFormValues>) => {
  const { error } = entryFormSchema.safeParse({ ...getNewEntryFormValues('2027-01-12'), ...patch });
  return Object.fromEntries(
    (error?.issues ?? []).map(({ path, message }) => [path.join('.'), message]),
  );
};

const line = {
  ...EMPTY_ENTRY_LINE,
  account: ACCOUNT,
  debit: MOST_DONG,
  foreignAmount: '999999999999999.99',
  description: LONGEST,
};
const pair = {
  ...EMPTY_ENTRY_PAIR,
  debitAccount: ACCOUNT,
  creditAccount: ACCOUNT,
  amount: MOST_DONG,
  description: LONGEST,
};
const longLine = {
  ...line,
  debit: MOST_DONG + 1,
  credit: MOST_DONG + 1,
  foreignAmount: '1000000000000000',
  description: `${LONGEST}a`,
};
const longPair = { ...pair, amount: MOST_DONG + 1, description: `${LONGEST}a` };

describe('entryFormSchema, the limits of the boxes (BA-Q-089, BA-Q-090)', () => {
  it('takes each box at its limit', () => {
    expect(refuse({ description: LONGEST, lines: [line] })).toEqual({});
    expect(refuse({ inputMode: EJournalEntryInputMode.Pair, pairs: [pair] })).toEqual({});
  });

  it('refuses each box one past it, by the code the server answers with', () => {
    expect(refuse({ description: `${LONGEST}a`, lines: [line, longLine] })).toEqual({
      description: EJournalIssueCode.EntryTextTooLong,
      'lines.1.debit': EJournalIssueCode.LineAmountTooLong,
      'lines.1.credit': EJournalIssueCode.LineAmountTooLong,
      'lines.1.foreignAmount': EJournalIssueCode.LineForeignAmountTooLong,
      'lines.1.description': EJournalIssueCode.LineTextTooLong,
    });
    expect(refuse({ inputMode: EJournalEntryInputMode.Pair, pairs: [longPair] })).toEqual({
      'pairs.0.amount': EJournalIssueCode.LineAmountTooLong,
      'pairs.0.description': EJournalIssueCode.LineTextTooLong,
    });
  });

  it('checks the rows of the way chosen: the others are not sent', () => {
    expect(refuse({ pairs: [longPair] })).toEqual({});
    expect(refuse({ inputMode: EJournalEntryInputMode.Pair, lines: [longLine] })).toEqual({});
  });
});
