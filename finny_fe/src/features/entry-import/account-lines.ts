import { EEntryImportAskCode } from '@finny/shared';

import { findChosen, NO_ACCOUNT_CHOICES } from './account-choices';

import type {
  ICodedRef,
  IEntryImportAccountAsk,
  IEntryImportAskRow,
  IEntryImportReview,
} from '@finny/shared';

import type { TAccountChoices, TAccountPlace } from './account-choices';

/** A line of "Tài khoản trong tệp" (design 4.17 bước 3). */
export interface IAccountLine {
  key: string;
  /** Why it is asked about; `null` for one the lookup table has an account for. */
  ask: EEntryImportAskCode | null;
  /** Its account is that of the lookup table ("Đã khớp"): nobody chose one here ("Đã chọn"). */
  isFromLookup: boolean;
  /** As the file has it; `null` for an empty old account. */
  code: string | null;
  /** Of an old account, in the lookup table. */
  name: string | null;
  /** 2g, "như 1121". */
  suggestedCode: string | null;
  /** Where one choice is made for all its rows; `null` for what is asked row by row. */
  place: TAccountPlace | null;
  /** The account its rows go to but for those chosen one by one. */
  account: ICodedRef | null;
  rows: IEntryImportAskRow[];
  isAnswered: boolean;
}

/** An empty old account, and one account on both sides, say nothing of any other row. */
const findPlace = ({ code, accountCode }: IEntryImportAccountAsk): TAccountPlace | null => {
  if (accountCode === null || code === EEntryImportAskCode.SameAccount) return null;
  return code === EEntryImportAskCode.AccountUnusable
    ? { accountCode }
    : { misaAccountCode: accountCode };
};

const toAskLine = (ask: IEntryImportAccountAsk, index: number): IAccountLine => {
  const { code, accountCode, accountName, suggestedCode, account, rows, isAnswered } = ask;
  const [first] = rows;
  // Two rows may ask the same row by row.
  const row = findPlace(ask) === null ? `${first?.rowNo ?? index}:${first?.side ?? ''}` : '';
  return {
    key: `${code}:${accountCode ?? ''}:${row}`,
    ask: code,
    isFromLookup: false,
    code: accountCode,
    name: accountName,
    suggestedCode,
    place: findPlace(ask),
    account,
    rows,
    isAnswered,
  };
};

/** What waits for an account first, then what the lookup table answers (1426-q1). */
export const composeAccountLines = (
  { asks, matches }: Pick<IEntryImportReview, 'asks' | 'matches'>,
  choices: TAccountChoices = NO_ACCOUNT_CHOICES,
): IAccountLine[] => [
  ...asks.map(toAskLine),
  ...matches.map(({ misaAccountCode, accountName, account, rows }): IAccountLine => ({
    key: `matched:${misaAccountCode}`,
    ask: null,
    isFromLookup: !findChosen(choices, { misaAccountCode }),
    code: misaAccountCode,
    name: accountName,
    suggestedCode: null,
    place: { misaAccountCode },
    account,
    rows,
    isAnswered: true,
  })),
];

const isOpen = ({ account }: IEntryImportAskRow, shared: ICodedRef | null): boolean =>
  (account ?? shared) === null;

/**
 * The rows a line still waits for. Those of an old account may be chosen for one by one: the others
 * are done. One account on both sides is of both.
 */
export const listOpenRows = ({ ask, account, rows }: IAccountLine): IEntryImportAskRow[] =>
  ask === EEntryImportAskCode.SameAccount ? rows : rows.filter((row) => isOpen(row, account));

/** A line with the choices made since the answer on screen, until the next one comes. */
export const withPendingChoices = (line: IAccountLine, choices: TAccountChoices): IAccountLine => {
  const account = (line.place && findChosen(choices, line.place)) ?? line.account;
  const rows = line.rows.map((row) => {
    const chosen = findChosen(choices, row);
    return chosen === undefined ? row : { ...row, account: chosen };
  });
  // Whether two sides still have one account only the next answer tells.
  const isAnswered =
    line.ask === EEntryImportAskCode.SameAccount
      ? line.isAnswered
      : !rows.some((row) => isOpen(row, account));
  return { ...line, account, rows, isAnswered };
};

/** Its rows an account was chosen for by themselves, the others being still without one too. */
export const countChosenApart = ({ place, rows }: IAccountLine): number =>
  place === null ? 0 : rows.filter((row) => row.account !== null).length;

/**
 * The accounts chosen that the answer did not take: each was stopped, divided or locked since the
 * list it was chosen from was read.
 */
export const listRefusedAccounts = (
  lines: readonly IAccountLine[],
  choices: TAccountChoices,
): ICodedRef[] => {
  const refused = lines.flatMap(({ place, account, rows }) => {
    const places = [
      ...(place ? [{ chosen: findChosen(choices, place), given: account }] : []),
      ...rows.map((row) => ({ chosen: findChosen(choices, row), given: row.account ?? account })),
    ];
    return places.flatMap(({ chosen, given }) =>
      chosen && chosen.id !== given?.id ? [chosen] : [],
    );
  });
  return [...new Map(refused.map((account) => [account.id, account])).values()];
};
