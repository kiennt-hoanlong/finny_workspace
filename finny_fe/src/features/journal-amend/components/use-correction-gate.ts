import { useState } from 'react';

import { EJournalEntryKind } from '@finny/shared';
import { useNavigate } from 'react-router';

import { journalEntryAmendPath } from '@/features/journal';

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
 * why (Figma 1475:219531). "Sửa" of a reversal opens its page only on "Vẫn sửa" (1d).
 */
export const useCorrectionGate = (entry: IJournalEntryDetail) => {
  const navigate = useNavigate();
  const check = useAmendCheckQuery(entry.id, { enabled: false, version: entry.version });
  const [pressed, setPressed] = useState<TCorrection | null>(null);
  const [refusal, setRefusal] = useState<ICorrectionRefusal | null>(null);
  const [opened, setOpened] = useState<IOpenedCorrection | null>(null);

  const proceed = (correction: TCorrection, allowed: IJournalAmendCheck): void => {
    const opensPage = correction === 'amend' && entry.kind !== EJournalEntryKind.Reversal;
    if (opensPage) void navigate(journalEntryAmendPath(entry.id));
    else setOpened({ correction, entry, postingDateRange: allowed.reversalPostingDateRange });
  };

  const press = async (correction: TCorrection): Promise<void> => {
    setPressed(correction);
    // What the cache holds may be old: a period is locked by someone else at any moment.
    const { data, error } = await check.refetch();
    setPressed(null);
    if (error || !data) {
      setRefusal({ correction, blockers: [], error });
      return;
    }
    const { allowed, blockers } = data[correction];
    if (allowed) proceed(correction, data);
    else setRefusal({ correction, blockers, error: null });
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
    /** "Vẫn sửa": the page does not ask again. */
    amendReversal: (): void => {
      void navigate(journalEntryAmendPath(entry.id), { state: REVERSAL_REMINDED_STATE });
    },
  };
};
