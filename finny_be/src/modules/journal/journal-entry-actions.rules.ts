import {
  EAuditModule,
  EJournalEntryAction,
  EJournalEntryCopyKind,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EPermissionAction,
  hasPermission,
} from '@finny/shared';
import { isCopyAllowed } from './journal-entry-copy.rules';

/** What decides the buttons of the page of one entry (chốt 18/12 lệ 9). */
export interface IActionCheck {
  status: EJournalEntryStatus;
  kind: EJournalEntryKind;
  origin: EJournalEntryOrigin;
  /** The cells the reader holds at the company of the entry. */
  held: readonly string[];
  /** The reader may not see what this entry says one person is paid (QT-59 d). */
  isMasked: boolean;
  /** The reader is shown a total in place of some of its lines, about pay or not as a whole. */
  hasHiddenLines: boolean;
  companyIsActive: boolean;
  /** The period of the posting date is locked (QT-02). */
  periodIsLocked: boolean;
  /** But for those a reversal has of its original (data-design 5.7). */
  hasOwnCashFlowLines: boolean;
}

const { Draft, Posted, Reversed } = EJournalEntryStatus;

/**
 * Every button the reader may use now, in the order of `EJournalEntryAction`. A write needs its
 * cell of FIN-13 and an active company (FIN-01 QT-16.2); what is refused on a locked period is not
 * offered there. The page adds nothing of its own.
 *
 * - Print: an entry of any status, a draft too (UC 4.2 bước 10, UC 4.7 bước 9), for whoever reads it.
 * - Duplicate, redo (QT-77): what `isCopyAllowed` says of the entry, for whoever sees all of it.
 * - Edit, delete, post a draft: one of a payroll import too, on its own (UC 4.16, 5d); posting is
 *   not offered on a locked period. The draft of a reversal, left from before v0.4.0 made them
 *   posted at once, is only deleted. One with lines hidden from the reader is not edited: the total
 *   shown to them would be saved in place of those lines (QT-59 d).
 * - Amend, cancel (QT-19, QT-28): a posted entry, whatever its kind (UC 4.5 1d). Reverse (QT-21): a
 *   posted entry of the normal kind; a reversal is cancelled instead. Only the cell, the status, the
 *   kind and the company count (chốt 18/12 lệ 9, ngoại lệ UF-2): a locked period, a year whose
 *   statements are issued and a year with no open period leave the button there, and route 3.1 says
 *   why when it is pressed (the box of design 4.5).
 * - Attach (QT-11 f): a file comes and goes on a posted or reversed entry of an open period.
 * - Edit cash flow (QT-79): the cash lines of a posted or reversed entry of an open period, but for
 *   those a reversal has of its original (data-design 5.7).
 */
export const composeAllowedActions = (check: IActionCheck): EJournalEntryAction[] => {
  const { status, kind, held, companyIsActive, periodIsLocked } = check;
  const can = (action: EPermissionAction): boolean =>
    hasPermission(held, EAuditModule.Fin13, action);
  const canWrite = (action: EPermissionAction): boolean => companyIsActive && can(action);
  const canCopy = (copyKind: EJournalEntryCopyKind): boolean =>
    isCopyAllowed(copyKind, check) && !check.isMasked && canWrite(EPermissionAction.Create);
  const isNormal = kind === EJournalEntryKind.Normal;
  const isEditableDraft = status === Draft && kind !== EJournalEntryKind.Reversal;
  const isPosted = status === Posted;
  const isOpenInBooks = (isPosted || status === Reversed) && !periodIsLocked;

  const offered: Record<EJournalEntryAction, boolean> = {
    [EJournalEntryAction.Print]: can(EPermissionAction.View),
    [EJournalEntryAction.Duplicate]: canCopy(EJournalEntryCopyKind.Duplicate),
    [EJournalEntryAction.EditDraft]:
      isEditableDraft && !check.hasHiddenLines && canWrite(EPermissionAction.Update),
    [EJournalEntryAction.DeleteDraft]: status === Draft && canWrite(EPermissionAction.Delete),
    [EJournalEntryAction.Post]:
      isEditableDraft && !periodIsLocked && canWrite(EPermissionAction.Post),
    [EJournalEntryAction.Amend]: isPosted && canWrite(EPermissionAction.AmendPosted),
    [EJournalEntryAction.Cancel]: isPosted && canWrite(EPermissionAction.AmendPosted),
    [EJournalEntryAction.Reverse]: isPosted && isNormal && canWrite(EPermissionAction.Post),
    [EJournalEntryAction.Redo]: canCopy(EJournalEntryCopyKind.Redo),
    [EJournalEntryAction.Attach]: isOpenInBooks && canWrite(EPermissionAction.AmendPosted),
    // As `canEdit` of route 6.1.
    [EJournalEntryAction.EditCashFlow]:
      isOpenInBooks && check.hasOwnCashFlowLines && canWrite(EPermissionAction.Post),
  };
  return Object.values(EJournalEntryAction).filter((action) => offered[action]);
};
