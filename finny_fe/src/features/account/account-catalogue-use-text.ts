import { EAccountCatalogue, EApiErrorCode } from '@finny/shared';

import { hasErrorCode } from '@/lib';

import { accountCatalogueUsesSchema } from './schemas';

import type { IAccountCatalogueUse } from '@finny/shared';
import type { TFunction } from 'i18next';

export interface IAccountCatalogueRefusal {
  accountCode: string;
  uses: IAccountCatalogueUse[];
}

/** What keeps the account in use (UC 4.2 1c); `null` for any other failure. */
export const findCatalogueRefusal = (error: unknown): IAccountCatalogueRefusal | null => {
  if (!hasErrorCode(error, EApiErrorCode.AccountUsedByCatalogues)) return null;
  const uses = accountCatalogueUsesSchema.safeParse(error.details).data ?? [];
  return uses.length > 0 ? { accountCode: error.mentions[0] ?? '', uses } : null;
};

const countAll = (uses: readonly IAccountCatalogueUse[]): number =>
  uses.reduce((total, { count }) => total + count, 0);

/**
 * 1c, word for word: one entry is named by its kind and code, more are counted by kind. An account
 * only cash sources use cannot be changed on them, so the sentence asks to stop those.
 */
export const describeCatalogueRefusal = (
  { accountCode, uses }: IAccountCatalogueRefusal,
  t: TFunction<'account'>,
): string => {
  const isNamed = countAll(uses) === 1;
  const places = uses.map(({ code, count, entries: [entry] }) =>
    isNamed && entry
      ? t(`catalogueUse.named.${code}`, { code: entry.code })
      : t(`catalogueUse.counted.${code}`, { count }),
  );
  const isCashOnly = uses.every(({ code }) => code === EAccountCatalogue.CashSource);
  return t(isCashOnly ? 'catalogueUse.cashSourcesOnly' : 'catalogueUse.any', {
    code: accountCode,
    places: places.join(', '),
  });
};

/**
 * The list under the sentence, once it only counts: what the user may view, the rest by number. Only
 * cash sources belong to a company, so only they may be left out.
 */
export const listCatalogueUses = (
  refusal: IAccountCatalogueRefusal | null,
  t: TFunction<'account'>,
): string[] =>
  refusal && countAll(refusal.uses) > 1
    ? refusal.uses.flatMap(({ code, count, entries }) => [
        ...entries.map((entry) => t(`catalogueUse.entry.${code}`, entry)),
        ...(count > entries.length
          ? [t('catalogueUse.hiddenCashSources', { count: count - entries.length })]
          : []),
      ])
    : [];
