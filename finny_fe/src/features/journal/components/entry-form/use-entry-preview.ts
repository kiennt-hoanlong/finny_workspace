import { ECashFlowClassification } from '@finny/shared';

import { useDebouncedValue } from '@/lib';

import { useJournalEntryPreviewQuery } from '../../hooks';
import {
  canPreviewEntry,
  dropUnreadableDays,
  getEntryLineSlots,
  toJournalEntryInput,
} from './entry-input';

import type { ICodedRef } from '@finny/shared';

import type { TEntryFormValues } from '../../form-schemas';
import type { IEntryInputExtras } from './entry-input';

/** How long the form waits after the last change before asking the server. */
const PREVIEW_DELAY_MS = 500;

/** The cash-flow indicator the server gives a line of a cash account (Bảng 4.2b row 18). */
export interface ICashFlowNote {
  /** The row of the form, from 0. */
  row: number;
  accountCode: string;
  /** `null`: "Chưa phân loại". */
  indicator: ICodedRef | null;
}

export interface IEntryPreviewView {
  /** "Tài khoản đối ứng" of each row of "Từng dòng"; empty where the server said nothing. */
  contraTexts: string[];
  /**
   * Nothing of a line whose cash flow someone split or chose: the mapping does not fill it. `null`
   * where it fills none: in the MISA version, which the cash flow does not read, and of a reversal,
   * whose lines keep the indicators of the entry it turns around.
   */
  cashFlowNotes: ICashFlowNote[] | null;
}

/**
 * What the server works out of the form while it is filled (route 1.4): the accounts of the other
 * side and the cash-flow indicators. It is asked once the user stops; the last answer stays on
 * screen meanwhile. What it finds wrong is not shown: that is said when the form is saved.
 */
export const useEntryPreview = (
  values: TEntryFormValues,
  extras: IEntryInputExtras,
): IEntryPreviewView => {
  const input = canPreviewEntry(values)
    ? toJournalEntryInput(dropUnreadableDays(values), extras)
    : null;
  // Compared as text: the form gives a new object on every render.
  const text = JSON.stringify(input);
  const isSettled = useDebouncedValue(text, PREVIEW_DELAY_MS) === text;
  const { data } = useJournalEntryPreviewQuery(isSettled ? input : null);

  const slots = getEntryLineSlots(values);
  const contraTexts = values.lines.map(() => '');
  (data?.lines ?? []).forEach(({ lineNo, contraAccountText }) => {
    const slot = slots[lineNo - 1];
    // A pair names its other account itself: the column stays empty, as drawn.
    if (slot?.side === null) contraTexts[slot.row] = contraAccountText;
  });
  const cashFlowNotes = (data?.cashFlowLines ?? []).flatMap(
    ({ lineNo, classification, indicator }) => {
      const slot = slots[lineNo - 1];
      if (!slot || classification === ECashFlowClassification.Excluded) return [];
      if (slot.lineId && values.chosenCashFlowLineIds.includes(slot.lineId)) return [];
      return [{ row: slot.row, accountCode: slot.account?.code ?? '', indicator }];
    },
  );
  return { contraTexts, cashFlowNotes };
};
