import type { ICodedRef, IEntryImportAskRow, IEntryImportChoices } from '@finny/shared';

/**
 * What an account is chosen for on "màn hình kiểm": all the rows of an old account, all those with an
 * account of the file, or one side of one row, which goes over the two others (1426-q2).
 */
export type TAccountPlace =
  | { misaAccountCode: string }
  | { accountCode: string }
  | Pick<IEntryImportAskRow, 'rowNo' | 'side'>;

interface IAccountChoice {
  place: TAccountPlace;
  /** `null`: a row put back with the others of its line. */
  account: ICodedRef | null;
}

/** The accounts chosen so far, each by its place. */
export type TAccountChoices = ReadonlyMap<string, IAccountChoice>;

export const NO_ACCOUNT_CHOICES: TAccountChoices = new Map();

const keyOf = (place: TAccountPlace): string => {
  if ('misaAccountCode' in place) return `misa:${place.misaAccountCode}`;
  return 'accountCode' in place
    ? `account:${place.accountCode}`
    : `row:${place.rowNo}:${place.side}`;
};

/** What was chosen at a place; `undefined` when nothing was. */
export const findChosen = (
  choices: TAccountChoices,
  place: TAccountPlace,
): ICodedRef | null | undefined => choices.get(keyOf(place))?.account;

/** The choices with this one in the place of the one before it. */
export const withChoice = (
  choices: TAccountChoices,
  place: TAccountPlace,
  account: ICodedRef | null,
): TAccountChoices => new Map([...choices, [keyOf(place), { place, account }]]);

/** The choices as every route of a check is sent them. */
export const toAccountInput = (
  choices: TAccountChoices,
): Pick<IEntryImportChoices, 'misaAccounts' | 'accounts' | 'rows'> => {
  const made = [...choices.values()].flatMap(({ place, account }) =>
    account === null ? [] : [{ place, accountId: account.id }],
  );
  return {
    misaAccounts: made.flatMap(({ place, accountId }) =>
      'misaAccountCode' in place ? [{ ...place, accountId }] : [],
    ),
    accounts: made.flatMap(({ place, accountId }) =>
      'accountCode' in place ? [{ ...place, accountId }] : [],
    ),
    rows: made.flatMap(({ place, accountId }) =>
      'rowNo' in place ? [{ ...place, accountId }] : [],
    ),
  };
};
