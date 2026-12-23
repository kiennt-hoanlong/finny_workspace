import { EAccountPostingBlock, ECatalogStatus } from '@finny/shared';
import { collectSubtree } from '../../common/rules/tree';
import { composePostableIds, findAccountPostingBlock } from './account.rules';

/** What the rule reads of each account of the chart. */
export interface IUsabilityAccount {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  companyId: string | null;
  company: { name: string } | null;
  status: ECatalogStatus;
  postingLocked: boolean;
}

/** An account as another catalogue, or an entry typed in, may use it at one company. */
export interface IAccountUse {
  id: string;
  code: string;
  name: string;
  /** The company an own account belongs to: a shared catalogue never points to one (QT-04). */
  ownerName: string | null;
  /** Why nothing is posted to it there; `null` when it can be (FIN-13 QT-14b). */
  block: EAccountPostingBlock | null;
  /**
   * For a blocked account, what to choose instead (issue #65): the first code below it that is
   * shared, postable at the company, active and not locked.
   */
  substituteCode: string | null;
}

/** Every account the company sees, by id. */
export const composeAccountUse = (
  accounts: readonly IUsabilityAccount[],
  companyId: string,
): Map<string, IAccountUse> => {
  const seen = accounts.filter((a) => a.companyId === null || a.companyId === companyId);
  const postableIds = composePostableIds(seen, companyId);
  const parentOf = new Map(seen.map((a) => [a.id, a.parentId]));
  const blockOf = (account: IUsabilityAccount): EAccountPostingBlock | null =>
    findAccountPostingBlock({ ...account, isPostable: postableIds.has(account.id) });
  const usable = seen
    .filter((account) => account.companyId === null && blockOf(account) === null)
    .sort((a, b) => a.code.localeCompare(b.code));

  const findSubstitute = (account: IUsabilityAccount): string | null => {
    const below = collectSubtree(account.id, parentOf);
    return usable.find(({ id }) => id !== account.id && below.has(id))?.code ?? null;
  };

  return new Map(
    seen.map((account) => {
      const block = blockOf(account);
      return [
        account.id,
        {
          id: account.id,
          code: account.code,
          name: account.name,
          ownerName: account.company?.name ?? null,
          block,
          substituteCode: block === null ? null : findSubstitute(account),
        },
      ];
    }),
  );
};
