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
  origin: EJournalEntryOrigin.Manual,
  held: ACCOUNTANT,
  isMasked: false,
  hasHiddenLines: false,
  companyIsActive: true,
  periodIsLocked: false,
  hasOwnCashFlowLines: false,
  ...overrides,
});

const { Print, Duplicate, EditDraft, DeleteDraft, Post, Amend, Cancel, Reverse, Redo } =
  EJournalEntryAction;

describe('composeAllowedActions (UC 4.7)', () => {
  it('offers a draft its print, edit, delete and post', () => {
    expect(composeAllowedActions(check({}))).toEqual([
      Print,
      Duplicate,
      EditDraft,
      DeleteDraft,
      Post,
    ]);
  });

  it.each(Object.values(EJournalEntryStatus))(
    'prints an entry that is %s for whoever only holds "Xem" (UC 4.7 bước 9)',
    (status) => {
      expect(composeAllowedActions(check({ status, held: cells() }))).toEqual([Print]);
    },
  );

  it('offers only what the cells allow', () => {
    expect(composeAllowedActions(check({ held: cells(EPermissionAction.Update) }))).toEqual([
      Print,
      EditDraft,
    ]);
    expect(composeAllowedActions(check({ held: [] }))).toEqual([]);
  });

  it('does not post on a locked period', () => {
    expect(composeAllowedActions(check({ periodIsLocked: true }))).toEqual([
      Print,
      Duplicate,
      EditDraft,
      DeleteDraft,
    ]);
  });

  it.each([
    // UC 4.16, 5d and UC 4.17: an entry of an import is posted and deleted on its own too.
    ['a draft of a payroll import', EJournalEntryOrigin.PayrollImport],
    ['a draft made of a catch-up file', EJournalEntryOrigin.EntryImport],
  ])('offers %s what it offers any other', (_name, origin) => {
    expect(composeAllowedActions(check({ origin }))).toEqual([
      Print,
      Duplicate,
      EditDraft,
      DeleteDraft,
      Post,
    ]);
    expect(composeAllowedActions(check({ origin, status: EJournalEntryStatus.Cancelled }))).toEqual(
      [Print, Duplicate, Redo],
    );
  });

  it('copies no pay for who may not see it (QT-59 d)', () => {
    const masked = { origin: EJournalEntryOrigin.PayrollImport, isMasked: true };
    expect(composeAllowedActions(check(masked))).toEqual([Print, EditDraft, DeleteDraft, Post]);
    expect(
      composeAllowedActions(check({ ...masked, status: EJournalEntryStatus.Cancelled })),
    ).toEqual([Print]);
  });

  it('edits no draft with lines hidden from the reader (QT-59 d)', () => {
    const { PayrollImport, Manual } = EJournalEntryOrigin;
    for (const over of [{ origin: PayrollImport, isMasked: true }, { origin: Manual }]) {
      const offered = composeAllowedActions(check({ ...over, hasHiddenLines: true }));
      expect(offered).not.toContain(EditDraft);
      expect(offered).toEqual(expect.arrayContaining([DeleteDraft, Post]));
    }
  });

  it('offers a posted entry of an open period everything after posting', () => {
    expect(
      composeAllowedActions(
        check({ status: EJournalEntryStatus.Posted, hasOwnCashFlowLines: true }),
      ),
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
        check({
          status: EJournalEntryStatus.Posted,
          periodIsLocked: true,
          hasOwnCashFlowLines: true,
        }),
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
      Print,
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

  it('offers the cash lines of any kind of entry, while it has some of its own', () => {
    const { Reversal, System } = EJournalEntryKind;
    const posted = { status: EJournalEntryStatus.Posted, hasOwnCashFlowLines: true };
    expect(composeAllowedActions(check({ ...posted, kind: System }))).toContain(
      EJournalEntryAction.EditCashFlow,
    );
    expect(composeAllowedActions(check({ ...posted, kind: Reversal }))).toContain(
      EJournalEntryAction.EditCashFlow,
    );
    expect(
      composeAllowedActions(check({ ...posted, kind: Reversal, hasOwnCashFlowLines: false })),
    ).not.toContain(EJournalEntryAction.EditCashFlow);
  });

  it('neither amends, cancels nor reverses an entry already reversed, and redoes it (BA-Q-100)', () => {
    const reversed = { status: EJournalEntryStatus.Reversed, hasOwnCashFlowLines: true };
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
