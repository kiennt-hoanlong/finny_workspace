import { useDebouncedValue } from '@/lib';

import { useJournalEntryPreviewQuery } from '../../hooks';
import { getCashFlowNotes, getDroppedIndicators } from './cash-flow-choice';
import {
  canPreviewEntry,
  dropUnreadableDays,
  getEntryLineSlots,
  toJournalEntryInput,
} from './entry-input';

import type { TEntryFormValues } from '../../form-schemas';
import type { ICashFlowNote, IDroppedIndicator } from './cash-flow-choice';
import type { IEntryInputExtras } from './entry-input';

/** How long the form waits after the last change before asking the server. */
const PREVIEW_DELAY_MS = 500;

export interface IEntryPreviewView {
  /** "Tài khoản đối ứng" of each row of "Từng dòng"; empty where the server said nothing. */
  contraTexts: string[];
  /**
   * `null` where the mapping fills no indicator in: in the MISA version, which the cash flow does
   * not read, and of a reversal, whose lines keep those of the entry it turns around.
   */
  cashFlowNotes: ICashFlowNote[] | null;
  droppedIndicators: IDroppedIndicator[];
  /** Field 18: the author changes the indicators, until the entry is posted. */
  canChooseIndicators: boolean;
}

/**
 * What the server works out of the form while it is filled (route 1.4): the accounts of the other
 * side and the cash-flow indicators. It is asked once the user stops; the last answer stays on
 * screen meanwhile. What it finds wrong is not shown: that is said when the form is saved. `draftId`:
 * of the draft on the form; none for a new entry.
 */
export const useEntryPreview = (
  values: TEntryFormValues,
  extras: IEntryInputExtras,
  draftId?: string,
): IEntryPreviewView => {
  // The indicators chosen on the form are laid over the answer, so that one shows once it is chosen.
  const input = canPreviewEntry(values)
    ? {
        ...toJournalEntryInput(dropUnreadableDays(values), extras),
        cashFlowOverrides: [],
        entryId: draftId,
      }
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
  const cashLines = data?.cashFlowLines ?? [];
  return {
    contraTexts,
    cashFlowNotes: getCashFlowNotes(cashLines, values),
    droppedIndicators: getDroppedIndicators(cashLines, values),
    canChooseIndicators: values.chosenCashFlowLineIds === null,
  };
};
