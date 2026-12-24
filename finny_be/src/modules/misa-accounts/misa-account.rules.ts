import { EApiErrorCode, IApiFieldError } from '@finny/shared';
import { fieldError } from '../../common/exceptions/fields-rejected';
import { IAccountUse } from '../accounts/account-usability.rules';

const FIELD = 'finnyAccountId';

/** What a request sent straight may name beside the Finny account of a row. */
export interface ISeededFields {
  code?: unknown;
  name?: unknown;
  status?: unknown;
}

/** QT-27 b: whether it asks for something of the row that is seeded and never changes. */
export const namesSeededField = ({ code, name, status }: ISeededFields): boolean =>
  [code, name, status].some((value) => value !== undefined);

/** The account a row takes, or why it may not. */
export type TFinnyAccountChoice =
  { account: IAccountUse; error: null } | { account: null; error: IApiFieldError };

const refuse = (code: EApiErrorCode, mentions: string[]): TFinnyAccountChoice => ({
  account: null,
  error: fieldError(FIELD, code, mentions),
});

/**
 * UC 4.6 bước 4: the account chosen for the row `code`, 3b checked before 3a. `chart` is what the
 * working company sees, by id. An account outside it, deleted or another company's own, is refused
 * without a code to quote: the screen names the one it holds.
 */
export const checkFinnyAccount = (
  code: string,
  finnyAccountId: string | null | undefined,
  chart: ReadonlyMap<string, IAccountUse>,
): TFinnyAccountChoice => {
  if (!finnyAccountId) {
    return refuse(EApiErrorCode.MisaAccountFinnyRequired, [code]);
  }
  const account = chart.get(finnyAccountId);
  if (!account) {
    return refuse(EApiErrorCode.MisaAccountFinnyUnusable, []);
  }
  if (account.ownerName === null && account.block === null) {
    return { account, error: null };
  }
  const { code: chosen, substituteCode } = account;
  return refuse(
    EApiErrorCode.MisaAccountFinnyUnusable,
    substituteCode === null ? [chosen] : [chosen, substituteCode],
  );
};
