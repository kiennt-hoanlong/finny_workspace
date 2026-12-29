import {
  EAuditModule,
  EJournalEntryAction,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EPermissionAction,
  hasPermission,
} from '@finny/shared';

/** What decides the buttons of the page of one entry (chốt 18/12 lệ 9). */
export interface IActionCheck {
  status: EJournalEntryStatus;
  kind: EJournalEntryKind;
  origin: EJournalEntryOrigin;
  /** The cells the reader holds at the company of the entry. */
  held: readonly string[];
  companyIsActive: boolean;
  /** The period of the posting date is locked (QT-02). */
  periodIsLocked: boolean;
  hasCashFlowLines: boolean;
}

const { Draft, Posted, Reversed, Cancelled } = EJournalEntryStatus;

/**
 * Every button the reader may use now, in the order of `EJournalEntryAction`. A write needs its
 * cell of FIN-13 and an active company (FIN-01 QT-16.2); what is refused on a locked period is not
 * offered there. The page adds nothing of its own.
 *
 * - Print: an entry in the books.
 * - Duplicate (QT-77): any entry made by hand, not a reversal and not of a payroll import.
 * - Edit, delete, post a draft: a draft of a payroll import is posted and deleted with the import;
 *   posting is not offered on a locked period. The draft of a reversal, left from before v0.4.0
 *   made them posted at once, is only deleted.
 * - Amend, cancel (QT-19, QT-28), reverse (QT-21): a posted entry of the normal kind; a reversal
 *   is neither amended, cancelled nor reversed. Only the cell, the status, the kind and the company
 *   count (chốt 18/12 lệ 9, ngoại lệ UF-2): a locked period, a year whose statements are issued and
 *   a year with no open period leave the button there, and route 3.1 says why when it is pressed
 *   (the box of design 4.5).
 * - Redo: an entry made by hand that was reversed or cancelled.
 * - Attach (QT-11 f): a file comes and goes on a posted or reversed entry of an open period.
 * - Edit cash flow (QT-79): the cash lines of a posted or reversed entry of an open period, not of
 *   a reversal (data-design 5.7).
 */
export const composeAllowedActions = (check: IActionCheck): EJournalEntryAction[] => {
  const { status, kind, origin, held, companyIsActive, periodIsLocked } = check;
  const can = (action: EPermissionAction): boolean =>
    hasPermission(held, EAuditModule.Fin13, action);
  const canWrite = (action: EPermissionAction): boolean => companyIsActive && can(action);
  const isManual = origin === EJournalEntryOrigin.Manual;
  const isNormal = kind === EJournalEntryKind.Normal;
  const isPayroll = origin === EJournalEntryOrigin.PayrollImport;
  const isInBooks = status !== Draft;
  const isEditableDraft = status === Draft && kind !== EJournalEntryKind.Reversal;
  const isNormalPosted = status === Posted && isNormal;
  const isOpenInBooks = (status === Posted || status === Reversed) && !periodIsLocked;

  const offered: Record<EJournalEntryAction, boolean> = {
    [EJournalEntryAction.Print]: isInBooks && can(EPermissionAction.View),
    [EJournalEntryAction.Duplicate]: isManual && isNormal && canWrite(EPermissionAction.Create),
    [EJournalEntryAction.EditDraft]: isEditableDraft && canWrite(EPermissionAction.Update),
    [EJournalEntryAction.DeleteDraft]:
      status === Draft && !isPayroll && canWrite(EPermissionAction.Delete),
    [EJournalEntryAction.Post]:
      isEditableDraft && !isPayroll && !periodIsLocked && canWrite(EPermissionAction.Post),
    [EJournalEntryAction.Amend]: isNormalPosted && canWrite(EPermissionAction.AmendPosted),
    [EJournalEntryAction.Cancel]: isNormalPosted && canWrite(EPermissionAction.AmendPosted),
    [EJournalEntryAction.Reverse]: isNormalPosted && canWrite(EPermissionAction.Post),
    [EJournalEntryAction.Redo]:
      (status === Reversed || status === Cancelled) &&
      isManual &&
      isNormal &&
      canWrite(EPermissionAction.Create),
    [EJournalEntryAction.Attach]: isOpenInBooks && canWrite(EPermissionAction.AmendPosted),
    // `canEdit` of route 6.1 refuses only a reversal (M-18): an entry of another kind keeps its
    // cash lines to classify too.
    [EJournalEntryAction.EditCashFlow]:
      isOpenInBooks &&
      kind !== EJournalEntryKind.Reversal &&
      check.hasCashFlowLines &&
      canWrite(EPermissionAction.Post),
  };
  return Object.values(EJournalEntryAction).filter((action) => offered[action]);
};
