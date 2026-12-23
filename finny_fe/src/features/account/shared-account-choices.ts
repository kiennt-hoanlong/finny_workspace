import { ECatalogStatus } from '@finny/shared';

import type { IAccountView, ICodedRef } from '@finny/shared';

/**
 * QT-04, issue #69 dòng 18: shared accounts in use at every level, by number. An account stopped
 * since stays a choice of the row that holds it.
 */
export const composeSharedAccountChoices = (
  accounts: readonly Pick<IAccountView, 'id' | 'code' | 'name' | 'isOwn' | 'status'>[],
  keptId: string | null,
): ICodedRef[] =>
  accounts
    .filter(
      ({ id, isOwn, status }) => id === keptId || (!isOwn && status === ECatalogStatus.Active),
    )
    .map(({ id, code, name }) => ({ id, code, name }))
    .sort((a, b) => a.code.localeCompare(b.code));
