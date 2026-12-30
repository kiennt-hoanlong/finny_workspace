import { ECashFlowClassification, matchCashFlowChoices } from '@finny/shared';

import { getEntryLineSlots } from './entry-input';

import type { ICashFlowLinePreview, ICashLinePlace, ICodedRef } from '@finny/shared';

import type { TCashFlowChoice, TEntryFormValues } from '../../form-schemas';
import type { IEntryLineSlot } from './entry-input';

/** The cash-flow indicator of the money of a line against some accounts (Bảng 4.2b row 18). */
export interface ICashFlowNote extends ICashLinePlace, Pick<IEntryLineSlot, 'row' | 'side'> {
  accountCode: string;
  amount: number;
  /** The money of its line goes to several indicators: the amount tells them apart. */
  isPart: boolean;
  /** `null`: "Chưa phân loại". */
  indicator: ICodedRef | null;
  /** The author chose the indicator. Without it the system filled it in. */
  choice: TCashFlowChoice | undefined;
  /** All of its line that still stand: once one more is chosen, those dropped are let go of. */
  cashFlowChoices: TCashFlowChoice[];
}

/** An indicator the author chose for money its line does not move that way any more. */
export interface IDroppedIndicator extends TCashFlowChoice, Pick<IEntryLineSlot, 'row' | 'side'> {
  accountCode: string;
}

/** "02 Tiền chi trả cho người cung cấp", as the lists of indicators have it. */
export const formatIndicator = ({ code, name }: ICodedRef): string => `${code} ${name}`;

/**
 * What the form tells of the cash lines the server cuts its lines into, with the indicators the
 * author chose over those the mapping gives. Nothing is told of money the mapping leaves out of
 * B03, nor of the lines of `chosenCashFlowLineIds`.
 */
export const getCashFlowNotes = (
  cashLines: ICashFlowLinePreview[],
  values: TEntryFormValues,
): ICashFlowNote[] =>
  getEntryLineSlots(values).flatMap(({ row, side, lineId, account, cashFlowChoices }, index) => {
    if (lineId && values.chosenCashFlowLineIds?.includes(lineId)) return [];
    const ofLine = cashLines.filter(({ lineNo }) => lineNo === index + 1);
    const matched = matchCashFlowChoices(ofLine, cashFlowChoices);
    return ofLine.flatMap((cashLine): ICashFlowNote[] => {
      const { groupNo, contraAccountText, amount, classification } = cashLine;
      const choice = matched.get(cashLine);
      if (classification === ECashFlowClassification.Excluded && !choice) return [];
      return [
        {
          row,
          side,
          groupNo,
          contraAccountText,
          accountCode: account?.code ?? '',
          amount,
          isPart: ofLine.length > 1,
          indicator: choice?.indicator ?? cashLine.indicator,
          choice,
          cashFlowChoices: [...matched.values()],
        },
      ];
    });
  });

/**
 * The indicators the author chose that go with no cash line any more, for the form to say: the
 * lines have changed since, and the server drops them with the save. None of a line whose cash lines
 * are not worked out yet.
 */
export const getDroppedIndicators = (
  cashLines: ICashFlowLinePreview[],
  values: TEntryFormValues,
): IDroppedIndicator[] =>
  getEntryLineSlots(values).flatMap(({ row, side, account, cashFlowChoices }, index) => {
    const ofLine = cashLines.filter(({ lineNo }) => lineNo === index + 1);
    if (ofLine.length === 0) return [];
    const standing = new Set(matchCashFlowChoices(ofLine, cashFlowChoices).values());
    return cashFlowChoices
      .filter((choice) => !standing.has(choice))
      .map((choice) => ({ ...choice, row, side, accountCode: account?.code ?? '' }));
  });

/**
 * What the line of a note holds once `indicator` is chosen there; `null`: the one the system fills
 * in again.
 */
export const chooseIndicator = (
  { cashFlowChoices, choice, groupNo, contraAccountText }: ICashFlowNote,
  indicator: ICodedRef | null,
): TCashFlowChoice[] => [
  ...cashFlowChoices.filter((made) => made !== choice),
  ...(indicator ? [{ groupNo, contraAccountText, indicator }] : []),
];
