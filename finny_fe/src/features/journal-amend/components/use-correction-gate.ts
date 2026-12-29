import { useState } from 'react';

import { useNavigate } from 'react-router';

import { journalEntryAmendPath } from '@/features/journal';

import { useAmendCheckQuery } from '../hooks';

import type {
  IJournalAmendCheck,
  IJournalEntryDetail,
  IJournalIssue,
  ILedgerDayRange,
} from '@finny/shared';

import type { TCorrection } from './correction-blocker-text';

/** Why a correction cannot be made now: the reasons the server gave, or the failure to ask it. */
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
  correction: Exclude<TCorrection, 'amend'>;
  entry: IJournalEntryDetail;
  /** The days "Ghi đảo" may take (QT-24.1). */
  postingDateRange: ILedgerDayRange | null;
}

/**
 * "Ghi đảo", "Hủy bút toán", "Sửa" of a posted entry. The buttons show by `allowedActions`; whether
 * the period is locked, or someone changed the entry, is asked again when one is pressed (lệ 9, chốt
 * 6a A3). Allowed, "Sửa" opens its page and the other two their dialog; refused, the lock box says
 * why (Figma 1475:219531).
 */
export const useCorrectionGate = (entry: IJournalEntryDetail) => {
  const navigate = useNavigate();
  const check = useAmendCheckQuery(entry.id, { enabled: false, version: entry.version });
  const [pressed, setPressed] = useState<TCorrection | null>(null);
  const [refusal, setRefusal] = useState<ICorrectionRefusal | null>(null);
  const [opened, setOpened] = useState<IOpenedCorrection | null>(null);

  const proceed = (correction: TCorrection, allowed: IJournalAmendCheck): void => {
    if (correction === 'amend') void navigate(journalEntryAmendPath(entry.id));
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
    press: (correction: TCorrection): void => {
      void press(correction);
    },
    refusal,
    /** A write refused for a reason that came after the check: the lock box says it too. */
    refuse: (correction: TCorrection, blockers: IJournalIssue[]): void => {
      setOpened(null);
      setRefusal({ correction, blockers, error: null });
    },
    closeRefusal: (): void => {
      setRefusal(null);
    },
    opened,
    close: (): void => {
      setOpened(null);
    },
  };
};
