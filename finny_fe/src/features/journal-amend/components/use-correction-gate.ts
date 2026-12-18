import { useState } from 'react';

import { useNavigate } from 'react-router';

import { journalEntryAmendPath, journalEntryReversePath } from '@/features/journal';

import { useAmendCheckQuery } from '../hooks';

import type { IJournalIssue } from '@finny/shared';

import type { TCorrection } from './correction-blocker-text';

/** Why a correction cannot be made now: the reasons the server gave, or the failure to ask it. */
export interface ICorrectionRefusal {
  correction: TCorrection;
  blockers: IJournalIssue[];
  error: Error | null;
}

/**
 * "Ghi đảo", "Hủy bút toán", "Sửa" of a posted entry. The buttons show by `allowedActions`; whether
 * the period is locked, or a reversal waits as a draft, is asked again when one is pressed (lệ 9,
 * chốt 6a A3). Allowed, "Sửa" and "Ghi đảo" open their pages and "Hủy bút toán" its dialog;
 * refused, the lock box says why (Figma 1475:219531).
 */
export const useCorrectionGate = (entryId: string) => {
  const navigate = useNavigate();
  const check = useAmendCheckQuery(entryId, { enabled: false });
  const [pressed, setPressed] = useState<TCorrection | null>(null);
  const [refusal, setRefusal] = useState<ICorrectionRefusal | null>(null);
  const [isCancelOpen, setCancelOpen] = useState(false);

  const proceed = (correction: TCorrection): void => {
    if (correction === 'amend') void navigate(journalEntryAmendPath(entryId));
    else if (correction === 'reverse') void navigate(journalEntryReversePath(entryId));
    else setCancelOpen(true);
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
    if (allowed) proceed(correction);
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
      setCancelOpen(false);
      setRefusal({ correction, blockers, error: null });
    },
    closeRefusal: (): void => {
      setRefusal(null);
    },
    isCancelOpen,
    closeCancel: (): void => {
      setCancelOpen(false);
    },
  };
};
