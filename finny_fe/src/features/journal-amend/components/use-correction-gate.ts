import { useState } from 'react';

import { EJournalEntryKind } from '@finny/shared';
import { useNavigate } from 'react-router';

import { journalEntryAmendPath } from '@/features/journal';
import { useIsMounted } from '@/lib';

import { useAmendCheckQuery } from '../hooks';
import { REVERSAL_REMINDED_STATE } from './amend/reversal-reminder';

import type {
  IJournalAmendCheck,
  IJournalEntryDetail,
  IJournalIssue,
  ILedgerDayRange,
} from '@finny/shared';

import type { TCorrection } from './correction-blocker-text';

/** Why a correction cannot be made now: what the server gave, or the failure to ask it. */
export interface ICorrectionRefusal {
  correction: TCorrection;
  blockers: IJournalIssue[];
  error: Error | null;
}

/**
 * The dialog of a correction, on the entry as it was when the button was pressed. The page reads the
 * entry again after a refusal; the dialog keeps the version its user has seen, so that pressing
 * again never writes over a change they have not (UC 4.5 4b).
 */
interface IOpenedCorrection {
  /** "Sửa" has a dialog only for a reversal, which it asks about first (1d). */
  correction: TCorrection;
  entry: IJournalEntryDetail;
  /** The days "Ghi đảo" may take (QT-24.1). */
  postingDateRange: ILedgerDayRange | null;
}

/**
 * "Ghi đảo", "Hủy bút toán", "Sửa" of a posted entry. The buttons show by `allowedActions`; whether
 * the period is locked, or someone changed the entry, is asked again when one is pressed (lệ 9, chốt
 * 6a A3). Allowed, "Sửa" opens its page and the other two their dialog; refused, the lock box says
 * why (Figma 1475:219531). "Sửa" of a reversal opens its page only on "Vẫn sửa" (1d), and asks
 * again then: the entry may have changed while its dialog was read.
 */
export const useCorrectionGate = (entry: IJournalEntryDetail) => {
  const navigate = useNavigate();
  const isMounted = useIsMounted();
  const check = useAmendCheckQuery(entry.id, { enabled: false, version: entry.version });
  const [pressed, setPressed] = useState<TCorrection | null>(null);
  const [refusal, setRefusal] = useState<ICorrectionRefusal | null>(null);
  const [opened, setOpened] = useState<IOpenedCorrection | null>(null);

  /**
   * What the server says of a correction it allows; `null` once the lock box says why not, or once
   * the page was left.
   */
  const ask = async (correction: TCorrection): Promise<IJournalAmendCheck | null> => {
    setPressed(correction);
    // What the cache holds may be old: a period is locked by someone else at any moment.
    const { data, error } = await check.refetch();
    // Leaving the page cancels the question, and gives what an earlier one was answered.
    if (!isMounted()) return null;
    setPressed(null);
    if (error || !data) {
      setRefusal({ correction, blockers: [], error });
      return null;
    }
    const { allowed, blockers } = data[correction];
    if (allowed) return data;
    setRefusal({ correction, blockers, error: null });
    return null;
  };

  const press = async (correction: TCorrection): Promise<void> => {
    const allowed = await ask(correction);
    if (!allowed) return;
    const opensPage = correction === 'amend' && entry.kind !== EJournalEntryKind.Reversal;
    if (opensPage) void navigate(journalEntryAmendPath(entry.id));
    else setOpened({ correction, entry, postingDateRange: allowed.reversalPostingDateRange });
  };

  const amendReversal = async (): Promise<void> => {
    setOpened(null);
    if (!(await ask('amend'))) return;
    void navigate(journalEntryAmendPath(entry.id), { state: REVERSAL_REMINDED_STATE });
  };

  return {
    pressed,
    /** One at a time: the buttons are held while the server answers. */
    press: (correction: TCorrection): void => {
      if (pressed === null) void press(correction);
    },
    refusal,
    closeRefusal: (): void => {
      setRefusal(null);
    },
    opened,
    close: (): void => {
      setOpened(null);
    },
    /** "Vẫn sửa": the page it opens does not remind again. */
    amendReversal: (): void => {
      void amendReversal();
    },
  };
};
