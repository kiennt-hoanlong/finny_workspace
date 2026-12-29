import {
  composePermissionCode,
  EAuditModule,
  EJournalEntryAction,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EPermissionAction,
} from '@finny/shared';
import { composeAllowedActions, IActionCheck } from './journal-entry-actions.rules';

const cells = (...actions: EPermissionAction[]): string[] =>
  [EPermissionAction.View, ...actions].map((action) =>
    composePermissionCode(EAuditModule.Fin13, action),
  );

const ACCOUNTANT = cells(
  EPermissionAction.Create,
  EPermissionAction.Update,
  EPermissionAction.Delete,
  EPermissionAction.Post,
  EPermissionAction.AmendPosted,
);

const check = (overrides: Partial<IActionCheck>): IActionCheck => ({
  status: EJournalEntryStatus.Draft,
  kind: EJournalEntryKind.Normal,
  revisionCount: 0,
  origin: EJournalEntryOrigin.Manual,
  held: ACCOUNTANT,
  companyIsActive: true,
  periodIsLocked: false,
  hasCashFlowLines: false,
  ...overrides,
});

const { Print, Duplicate, EditDraft, DeleteDraft, Post, Amend, Cancel, Reverse, Redo } =
  EJournalEntryAction;

describe('composeAllowedActions (UC 4.7)', () => {
  it('offers a draft its edit, delete and post', () => {
    expect(composeAllowedActions(check({}))).toEqual([Duplicate, EditDraft, DeleteDraft, Post]);
  });

  it('offers only what the cells allow', () => {
    expect(composeAllowedActions(check({ held: cells(EPermissionAction.Update) }))).toEqual([
      EditDraft,
    ]);
    expect(composeAllowedActions(check({ held: [] }))).toEqual([]);
  });

  it('keeps a draft of a payroll import with its import, and does not post on a locked period', () => {
    expect(composeAllowedActions(check({ origin: EJournalEntryOrigin.PayrollImport }))).toEqual([
      EditDraft,
    ]);
    expect(composeAllowedActions(check({ periodIsLocked: true }))).toEqual([
      Duplicate,
      EditDraft,
      DeleteDraft,
    ]);
  });

  it('offers a posted entry of an open period everything after posting', () => {
    expect(
      composeAllowedActions(check({ status: EJournalEntryStatus.Posted, hasCashFlowLines: true })),
    ).toEqual([
      Print,
      Duplicate,
      Amend,
      Cancel,
      Reverse,
      EJournalEntryAction.Attach,
      EJournalEntryAction.EditCashFlow,
    ]);
  });

  it('keeps amend, cancel and reverse on a locked period: 3.1 says why (lệ 9, UF-2)', () => {
    expect(
      composeAllowedActions(
        check({ status: EJournalEntryStatus.Posted, periodIsLocked: true, hasCashFlowLines: true }),
      ),
    ).toEqual([Print, Duplicate, Amend, Cancel, Reverse]);
  });

  it('amends and cancels with Sửa hủy, reverses with Ghi sổ', () => {
    const posted = { status: EJournalEntryStatus.Posted };
    expect(
      composeAllowedActions(check({ ...posted, held: cells(EPermissionAction.AmendPosted) })),
    ).toEqual([Print, Amend, Cancel, EJournalEntryAction.Attach]);
    expect(
      composeAllowedActions(check({ ...posted, held: cells(EPermissionAction.Post) })),
    ).toEqual([Print, Reverse]);
  });

  it('only deletes the draft of a reversal, left from before they were posted at once', () => {
    expect(composeAllowedActions(check({ kind: EJournalEntryKind.Reversal }))).toEqual([
      DeleteDraft,
    ]);
  });

  it('amends and cancels a reversal, and does not turn it around in its turn (UC 4.5 1d)', () => {
    expect(
      composeAllowedActions(
        check({ status: EJournalEntryStatus.Posted, kind: EJournalEntryKind.Reversal }),
      ),
    ).toEqual([Print, Amend, Cancel, EJournalEntryAction.Attach]);
  });

  it('offers no write on an inactive company (FIN-01 QT-16.2)', () => {
    expect(
      composeAllowedActions(check({ status: EJournalEntryStatus.Posted, companyIsActive: false })),
    ).toEqual([Print]);
  });

  it('offers the cash lines of a reversal once they are its own, those of another entry as usual', () => {
    const posted = { status: EJournalEntryStatus.Posted, hasCashFlowLines: true };
    const reversal = { ...posted, kind: EJournalEntryKind.Reversal };
    expect(composeAllowedActions(check(reversal))).not.toContain(EJournalEntryAction.EditCashFlow);
    expect(composeAllowedActions(check({ ...reversal, revisionCount: 1 }))).toContain(
      EJournalEntryAction.EditCashFlow,
    );
    expect(composeAllowedActions(check({ ...posted, kind: EJournalEntryKind.System }))).toContain(
      EJournalEntryAction.EditCashFlow,
    );
    expect(composeAllowedActions(check({ ...posted, hasCashFlowLines: false }))).not.toContain(
      EJournalEntryAction.EditCashFlow,
    );
  });

  it('neither amends, cancels nor reverses an entry already reversed, and redoes it (BA-Q-100)', () => {
    const reversed = { status: EJournalEntryStatus.Reversed, hasCashFlowLines: true };
    expect(composeAllowedActions(check(reversed))).toEqual([
      Print,
      Duplicate,
      Redo,
      EJournalEntryAction.Attach,
      EJournalEntryAction.EditCashFlow,
    ]);
    expect(composeAllowedActions(check({ ...reversed, periodIsLocked: true }))).toEqual([
      Print,
      Duplicate,
      Redo,
    ]);
  });
});
