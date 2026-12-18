import { EExchangeRateType } from '@finny/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useToast } from '@mindra-ui';

import { bookRateOptions } from '../../queries';
import { POSTING_ACCOUNT_FILTER, useAccountOptions } from '../pickers';
import {
  canUseBookRate,
  followEntryRate,
  isForeignLine,
  toForeignState,
  withDong,
} from './foreign-line';

import type { ICodedRef } from '@finny/shared';

import type { TEntryLineFormValues } from '../../form-schemas';
import type { TEntryFormApi, TEntryLinesApi } from './use-entry-lines';

/**
 * The lines of an entry in a foreign currency (QT-15, chốt 18/12 mục 2): the user types the
 * foreign amount and the rate of a line, and its dong follows, on the side chosen. "Ghi sổ" takes
 * the rate of the fund source from route 1.8.
 */
export const useForeignLines = (form: TEntryFormApi, lines: TEntryLinesApi) => {
  const { t } = useTranslation('journal');
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { findAccount } = useAccountOptions(POSTING_ACCOUNT_FILTER);
  const { getValues } = form;

  const reprice = (index: number, patch: Partial<TEntryLineFormValues>): void => {
    lines.change(index, withDong({ ...getValues(`lines.${index}`), ...patch }));
  };

  const fillBookRate = (index: number): void => {
    const line = getValues(`lines.${index}`);
    const postingDate = getValues('postingDate');
    if (line.rateType !== EExchangeRateType.Book || !line.fundSource || !postingDate) return;
    const fundSourceId = line.fundSource.id;
    void queryClient.query(bookRateOptions({ fundSourceId, postingDate })).then(
      ({ rate }) => {
        // The row may have changed meanwhile: only the same choice takes the answer.
        const current = getValues(`lines.${index}`);
        const isSame =
          current.rateType === EExchangeRateType.Book && current.fundSource?.id === fundSourceId;
        if (isSame && rate !== null) reprice(index, { lineExchangeRate: Number(rate) });
      },
      () => {
        showToast(t('entryForm.foreign.bookRateFailed', { lineNo: index + 1 }), 'destructive');
      },
    );
  };

  return {
    changeAmount: (index: number, foreignAmount: number | null): void => {
      reprice(index, { foreignAmount });
    },
    changeRate: (index: number, lineExchangeRate: number | null): void => {
      reprice(index, { lineExchangeRate });
    },
    /** Back to "Thực tế", the line takes the rate of the entry again (QT-15 c). */
    changeRateType: (index: number, rateType: EExchangeRateType): void => {
      const isActual = rateType === EExchangeRateType.Actual;
      reprice(
        index,
        isActual ? { rateType, lineExchangeRate: getValues('exchangeRate') } : { rateType },
      );
      fillBookRate(index);
    },
    changeFundSource: (index: number, fundSource: ICodedRef | null): void => {
      lines.change(index, { fundSource });
      fillBookRate(index);
    },
    /** "Bấm vào ô bên kia thì chuyển bên"; off the sides of "Ghi sổ", the line is "Thực tế". */
    switchSide: (index: number, side: TEntryLineFormValues['side']): void => {
      const line = getValues(`lines.${index}`);
      const keepsRate =
        line.rateType !== EExchangeRateType.Book ||
        canUseBookRate(findAccount(line.account?.id ?? null), side);
      const actual = {
        rateType: EExchangeRateType.Actual,
        lineExchangeRate: getValues('exchangeRate'),
      };
      reprice(index, keepsRate ? { side } : { side, ...actual });
    },
    /** A new currency or rate of the entry: lines start or stop being foreign, "Thực tế" follow. */
    followEntry: (): void => {
      const currencyCode = getValues('currencyCode');
      const entryRate = getValues('exchangeRate');
      getValues('lines').forEach((line, index) => {
        const isForeign = isForeignLine(findAccount(line.account?.id ?? null), currencyCode);
        const next = followEntryRate(toForeignState(line, isForeign, entryRate), entryRate);
        if (next !== line) lines.change(index, next);
      });
    },
  };
};

export type TForeignLinesApi = ReturnType<typeof useForeignLines>;
