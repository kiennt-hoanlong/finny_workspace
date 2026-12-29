import { useQueryClient } from '@tanstack/react-query';

import { accountListOptions } from '@/features/account';

import { partnerTermsOptions } from '../../queries';
import { findOffered, POSTING_ACCOUNT_FILTER } from '../pickers';
import { ACCOUNT_OF_SIDE } from './line-usage';

import type { IAccountView, ICodedRef } from '@finny/shared';

import type { TEntrySideFormValues } from '../../form-schemas';
import type { TEntryFormApi } from './use-entry-lines';
import type { TEntryPairsApi } from './use-entry-pairs';
import type { TForeignLinesApi } from './use-foreign-lines';

type TFillIn = (account: IAccountView) => void;

/** Not a copied row whose account is out of use since: the user chooses that again (QT-77). */
const isWaiting = (
  { partner, stoppedRefs }: Pick<TEntrySideFormValues, 'partner' | 'stoppedRefs'>,
  account: ICodedRef | null,
  partnerId: string,
): boolean => account === null && partner?.id === partnerId && !stoppedRefs.includes('account');

interface IPartnerAccountRows {
  foreign: Pick<TForeignLinesApi, 'changeAccount'>;
  pairs: Pick<TEntryPairsApi, 'changeAccount'>;
}

/**
 * UC 4.2 bước 5: a partner put on a row without an account brings the one its debts are kept on
 * (FIN-03 QT-10 a). The server picks it, and none for a partner that is both a customer and a
 * supplier, or whose account takes no line: the box stays blank, for the user to choose.
 */
export const usePartnerAccounts = (form: TEntryFormApi, rows: IPartnerAccountRows) => {
  const queryClient = useQueryClient();

  /** One for each row of the partner that has no account yet. */
  const listFills = (partnerId: string): TFillIn[] => {
    const { lines, pairs } = form.getValues();
    const ofLines = lines.flatMap((line, index): TFillIn[] =>
      isWaiting(line, line.account, partnerId)
        ? [(account) => rows.foreign.changeAccount(index, account)]
        : [],
    );
    const ofPairs = pairs.flatMap((pair, index) =>
      (['debit', 'credit'] as const).flatMap((side): TFillIn[] =>
        isWaiting(pair[side], pair[ACCOUNT_OF_SIDE[side]], partnerId)
          ? [(account) => rows.pairs.changeAccount(index, side, account)]
          : [],
      ),
    );
    return [...ofLines, ...ofPairs];
  };

  return (partnerId: string): void => {
    if (listFills(partnerId).length === 0) return;
    void Promise.all([
      queryClient.query(partnerTermsOptions([partnerId])),
      // The chart as the pickers have it, which a partner chosen at once does not wait for.
      queryClient.query({ ...accountListOptions(POSTING_ACCOUNT_FILTER), staleTime: 'static' }),
    ]).then(
      ([[terms], chart]) => {
        const account = findOffered(chart, POSTING_ACCOUNT_FILTER, terms?.defaultAccountId);
        // Listed again: an account chosen meanwhile stays. One that tracks no partner is not the
        // account of a debt, and would take the partner just chosen off the row.
        if (account?.tracksPartner) listFills(partnerId).forEach((fillIn) => fillIn(account));
      },
      // The box stays blank, as for a partner that brings no account.
      () => undefined,
    );
  };
};
