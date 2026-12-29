import { useTranslation } from 'react-i18next';

import { formatVnd } from '@/lib';
import { readIsoDate } from '@mindra-ui';

import { formatForeignAmount } from '../../format';
import { useBookRateQueries } from '../../hooks';
import { POSTING_ACCOUNT_FILTER, useAccountOptions } from '../pickers';
import { isFilledAtBookRate, isOverBalance, toForeignText } from './foreign-line';

import type { ICodedRef } from '@finny/shared';

import type { TEntryFormValues } from '../../form-schemas';

/** Each fund source once, in the order the lines name them. */
const listOnce = (sources: (ICodedRef | null)[]): ICodedRef[] => {
  const byId = new Map<string, ICodedRef>();
  sources.forEach((source) => {
    if (source) byId.set(source.id, source);
  });
  return [...byId.values()];
};

/** What is said of one fund source under the table. */
export interface ISourceNote {
  fundSourceId: string;
  text: string;
  /** Its balance could not be read, and can be asked for again. */
  isFailed: boolean;
}

interface ISourceBalances {
  /** By row: the line pays more than its fund source holds. `null` for the other rows. */
  reminders: (string | null)[];
  /** "Nguồn tiền … còn …", once for each fund source: what the user works the dong out from. */
  sourceNotes: ISourceNote[];
}

interface ISourceBalancesOptions {
  /** The posted entry being amended, if any: the balances are without it. */
  amendedEntryId?: string;
  /** A save was pressed: what it waits for is said, even over a balance read before. */
  isSaveWaiting: boolean;
}

/**
 * UC 4.2, 5e: what the fund sources of the lines paid at "Ghi sổ" hold on the posting date. None of
 * it stops a save or a posting.
 */
export const useSourceBalances = (
  values: Pick<TEntryFormValues, 'currencyCode' | 'lines' | 'postingDate'>,
  { amendedEntryId, isSaveWaiting }: ISourceBalancesOptions,
): ISourceBalances => {
  const { t } = useTranslation('journal');
  const { findAccount } = useAccountOptions(POSTING_ACCOUNT_FILTER);
  const { currencyCode: currency, lines } = values;
  const postingDate = readIsoDate(values.postingDate);

  const paidFrom = lines.map((line) =>
    isFilledAtBookRate(line, findAccount(line.account?.id ?? null)) ? line.fundSource : null,
  );
  const sources = postingDate === null ? [] : listOnce(paidFrom);
  const reads = useBookRateQueries(
    postingDate === null
      ? []
      : sources.map(({ id }) => ({
          fundSourceId: id,
          postingDate,
          excludeEntryId: amendedEntryId,
        })),
  );
  const balances = new Map(
    sources.map(({ id }, at) => [id, reads[at]?.isSuccess ? reads[at].data : undefined]),
  );

  const describeSource = ({ id, name: fundSource }: ICodedRef, at: number): ISourceNote => {
    const balance = balances.get(id);
    const isReading = reads[at]?.isFetching === true;
    if (balance && !(isReading && isSaveWaiting)) {
      const foreignBalance = formatForeignAmount(balance.foreignBalance);
      const dong = formatVnd(balance.balance, t);
      const text = t('entryForm.foreign.balance', { fundSource, foreignBalance, currency, dong });
      return { fundSourceId: id, text, isFailed: false };
    }
    const isFailed = reads[at]?.isError === true && !isReading;
    const key = isFailed ? 'entryForm.foreign.balanceFailed' : 'entryForm.foreign.balanceReading';
    return { fundSourceId: id, text: t(key, { fundSource }), isFailed };
  };

  return {
    reminders: lines.map(({ foreignAmount }, index) => {
      const source = paidFrom[index];
      const balance = source ? balances.get(source.id) : undefined;
      if (!source || !balance || foreignAmount === null) return null;
      if (!isOverBalance(foreignAmount, balance)) return null;
      return t('entryForm.foreign.overBalance', {
        lineNo: index + 1,
        fundSource: source.name,
        balance: formatForeignAmount(balance.foreignBalance),
        amount: formatForeignAmount(toForeignText(foreignAmount)),
        currency,
      });
    }),
    sourceNotes: sources.map(describeSource),
  };
};
