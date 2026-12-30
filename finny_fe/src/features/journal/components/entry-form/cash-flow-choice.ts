import { ECashFlowClassification, findChosenCashLine } from '@finny/shared';

import { getEntryLineSlots } from './entry-input';

import type { ICashFlowLinePreview, ICashLinePlace, ICodedRef } from '@finny/shared';

import type { TCashFlowChoice, TEntryFormValues } from '../../form-schemas';
import type { IEntryLineSlot } from './entry-input';

/** The cash-flow indicator of the money of a line against some accounts (Bảng 4.2b row 18). */
export interface ICashFlowNote
  extends ICashLinePlace, Pick<IEntryLineSlot, 'row' | 'side' | 'cashFlowChoices'> {
  accountCode: string;
  amount: number;
  /** The money of its line goes to several indicators: the amount tells them apart. */
  isPart: boolean;
  /** `null`: "Chưa phân loại". */
  indicator: ICodedRef | null;
  /** The author chose the indicator. Without it the system filled it in. */
  choice: TCashFlowChoice | undefined;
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
    return ofLine.flatMap((cashLine): ICashFlowNote[] => {
      const { groupNo, contraAccountText, amount, classification } = cashLine;
      const choice = cashFlowChoices.find((made) => findChosenCashLine(ofLine, made) === cashLine);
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
          cashFlowChoices,
        },
      ];
    });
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
