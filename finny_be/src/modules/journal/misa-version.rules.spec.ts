import {
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EMisaEntryAction,
  EMisaEntryLabel,
  EMisaEntryState,
  IJournalIssue,
} from '@finny/shared';
import {
  composeMisaActions,
  composeMisaStanding,
  findMisaIssues,
  IMisaIssueCheck,
  IMisaMarks,
  IMisaOriginal,
  IMisaRow,
  isInMisaVersion,
  isMisaChoiceMade,
  originalChangesOf,
  readMisaMarks,
} from './misa-version.rules';

const { Posted, Reversed, Cancelled, Draft } = EJournalEntryStatus;
const { Edit, Keep, TakeOriginal } = EMisaEntryAction;
const { Edited, LeftOpen, OriginalChanged, NeedsReexport } = EMisaEntryLabel;
const { Error: ERROR, Warning: WARNING } = EJournalIssueSeverity;

const originalOf = (over: Partial<IMisaOriginal> = {}): IMisaOriginal => ({
  status: Posted,
  revisionCount: 0,
  needsMisaReexport: false,
  ...over,
});

const rowOf = (over: Partial<IMisaRow> = {}): IMisaRow => ({
  originalChanges: 0,
  isClosed: false,
  isLeftOpen: false,
  isEdited: false,
  ...over,
});

const standingOf = (original: IMisaOriginal, row: IMisaRow | null) =>
  composeMisaStanding(readMisaMarks(original, row));

describe('misa version rules (UC 4.18 to 4.20)', () => {
  describe('originalChangesOf', () => {
    it('counts the amendments, then the cancellation, and no reversal', () => {
      expect(originalChangesOf({ status: Posted, revisionCount: 0 })).toBe(0);
      expect(originalChangesOf({ status: Posted, revisionCount: 2 })).toBe(2);
      expect(originalChangesOf({ status: Reversed, revisionCount: 2 })).toBe(2);
      expect(originalChangesOf({ status: Cancelled, revisionCount: 2 })).toBe(3);
    });
  });

  describe('isInMisaVersion', () => {
    it('holds every entry on the books, touched there or not', () => {
      expect(isInMisaVersion({ status: Posted }, null)).toBe(true);
      expect(isInMisaVersion({ status: Reversed }, rowOf())).toBe(true);
    });

    it('lets a cancelled entry go, unless it was edited there', () => {
      expect(isInMisaVersion({ status: Cancelled }, null)).toBe(false);
      expect(isInMisaVersion({ status: Cancelled }, rowOf({ isClosed: true }))).toBe(false);
      expect(isInMisaVersion({ status: Cancelled }, rowOf({ isEdited: true }))).toBe(true);
    });

    it('never holds a draft', () => {
      expect(isInMisaVersion({ status: Draft }, null)).toBe(false);
    });
  });

  describe('the state and the labels', () => {
    it('takes an entry nobody touched as open, without a label', () => {
      expect(standingOf(originalOf(), null)).toEqual({ state: EMisaEntryState.Open, labels: [] });
      expect(standingOf(originalOf({ needsMisaReexport: true }), null).labels).toEqual([
        NeedsReexport,
      ]);
    });

    it('keeps an entry closed until its original changes', () => {
      const closed = rowOf({ isClosed: true });
      expect(standingOf(originalOf(), closed).state).toBe(EMisaEntryState.Closed);
      expect(standingOf(originalOf({ status: Reversed }), closed).state).toBe(
        EMisaEntryState.Closed,
      );
      expect(standingOf(originalOf({ revisionCount: 1 }), closed)).toEqual({
        state: EMisaEntryState.Open,
        labels: [],
      });
    });

    it('marks an entry edited there whose original changed since, by an amendment or its end', () => {
      const edited = rowOf({ isClosed: true, isEdited: true, originalChanges: 1 });
      expect(standingOf(originalOf({ revisionCount: 1 }), edited)).toEqual({
        state: EMisaEntryState.Closed,
        labels: [Edited],
      });
      expect(standingOf(originalOf({ revisionCount: 2 }), edited)).toEqual({
        state: EMisaEntryState.Open,
        labels: [Edited, OriginalChanged],
      });
      expect(
        standingOf(originalOf({ status: Cancelled, revisionCount: 1 }), edited).labels,
      ).toEqual([Edited, OriginalChanged]);
    });

    it('gives several labels at once, in one order', () => {
      const row = rowOf({ isLeftOpen: true, isEdited: true });
      const original = originalOf({ revisionCount: 1, needsMisaReexport: true });
      expect(standingOf(original, row).labels).toEqual([
        Edited,
        LeftOpen,
        OriginalChanged,
        NeedsReexport,
      ]);
    });
  });

  describe('composeMisaActions', () => {
    const marks = (over: Partial<IMisaMarks> = {}): IMisaMarks => ({
      isClosed: false,
      isLeftOpen: false,
      isEdited: false,
      isOriginalChanged: false,
      needsMisaReexport: false,
      ...over,
    });
    const everyone = { canWrite: true, isPayHidden: false };
    const actionsOf = (over: Partial<IMisaMarks>, status: EJournalEntryStatus = Posted) =>
      composeMisaActions({ marks: marks(over), status, ...everyone });

    it('offers to edit, and to take the original again once edited', () => {
      expect(actionsOf({})).toEqual([Edit]);
      expect(actionsOf({ isClosed: true })).toEqual([Edit]);
      expect(actionsOf({ isEdited: true })).toEqual([Edit, TakeOriginal]);
    });

    it('offers the two contents once the original changed, and only its own when cancelled', () => {
      const changed = { isEdited: true, isOriginalChanged: true };
      expect(actionsOf(changed)).toEqual([Keep, TakeOriginal]);
      expect(actionsOf(changed, Reversed)).toEqual([Keep, TakeOriginal]);
      expect(actionsOf(changed, Cancelled)).toEqual([TakeOriginal]);
    });

    it('offers nothing to someone who may not write', () => {
      const edited = { marks: marks({ isEdited: true }), status: Posted, ...everyone };
      expect(composeMisaActions({ ...edited, canWrite: false })).toEqual([]);
    });

    it('offers no edit to someone who does not see every line (QT-59 d)', () => {
      const edited = { marks: marks({ isEdited: true }), status: Posted, ...everyone };
      expect(composeMisaActions({ ...edited, isPayHidden: true })).toEqual([TakeOriginal]);
    });
  });

  describe('isMisaChoiceMade', () => {
    const labelled = { isEdited: true, isOriginalChanged: true };
    const kept = { isEdited: true, isOriginalChanged: false };
    const following = { isEdited: false, isOriginalChanged: false };

    it('is so once the label is gone, whoever took it away', () => {
      expect(isMisaChoiceMade(Keep, labelled, null)).toBe(false);
      expect(isMisaChoiceMade(TakeOriginal, labelled, null)).toBe(false);
      expect(isMisaChoiceMade(Keep, kept, Keep)).toBe(true);
      expect(isMisaChoiceMade(Keep, following, TakeOriginal)).toBe(true);
      expect(isMisaChoiceMade(TakeOriginal, following, TakeOriginal)).toBe(true);
    });

    it('tells an entry kept as edited from one edited again', () => {
      expect(isMisaChoiceMade(TakeOriginal, kept, Keep)).toBe(true);
      expect(isMisaChoiceMade(TakeOriginal, kept, Edit)).toBe(false);
    });

    it('never stands for an edit', () => {
      expect(isMisaChoiceMade(Edit, following, TakeOriginal)).toBe(false);
    });
  });

  describe('findMisaIssues', () => {
    const issueOf = (
      code: IJournalIssue['code'],
      over: Partial<IJournalIssue> = {},
    ): IJournalIssue => ({ code, severity: ERROR, ...over });
    const find = (issues: IJournalIssue[], over: Partial<IMisaIssueCheck> = {}) =>
      findMisaIssues(issues, {
        postingDate: '2027-01-20',
        period: { startDate: '2027-01-01', endDate: '2027-01-31' },
        isReversal: false,
        documentTypeId: 'pkt',
        documentType: { code: 'PKT', isActive: true },
        savedDocumentTypeId: 'pkt',
        ...over,
      });

    it('lets an entry be edited in a period that is locked', () => {
      expect(
        find([
          issueOf(EJournalIssueCode.PeriodNotOpen, {
            field: 'postingDate',
            params: { period: '2027-01' },
          }),
        ]),
      ).toEqual([]);
    });

    it('keeps the entry in its period, whatever else is wrong with the date (4b)', () => {
      const outside = {
        code: EJournalIssueCode.PostingDateOutsidePeriod,
        severity: ERROR,
        field: 'postingDate',
        params: { period: '2027-01', from: '2027-01-01', to: '2027-01-31' },
      };
      expect(find([], { postingDate: '2027-02-01' })).toEqual([outside]);
      expect(find([], { postingDate: '2026-12-31' })).toEqual([outside]);
      expect(
        find([issueOf(EJournalIssueCode.PeriodNotFound, { field: 'postingDate' })], {
          postingDate: '2031-01-01',
        }),
      ).toEqual([outside]);
      expect(find([], { postingDate: '2027-01-01' })).toEqual([]);
      expect(find([], { postingDate: '2027-01-31' })).toEqual([]);
    });

    it('refuses what a draft is only warned about', () => {
      expect(
        find([
          issueOf(EJournalIssueCode.EntryUnbalanced, {
            severity: WARNING,
            params: { difference: 3_000_000 },
          }),
          issueOf(EJournalIssueCode.LinePartyRequired, { severity: WARNING, lineNo: 3 }),
        ]),
      ).toEqual([
        {
          code: EJournalIssueCode.EntryUnbalanced,
          severity: ERROR,
          params: { difference: 3_000_000 },
        },
        { code: EJournalIssueCode.LinePartyRequired, severity: ERROR, lineNo: 3 },
      ]);
    });

    it('takes any document number: the sequences are those of the original books', () => {
      expect(
        find([
          issueOf(EJournalIssueCode.DocumentNumberDuplicate, { field: 'documentNumber' }),
          issueOf(EJournalIssueCode.DocumentNumberExceedsSequence, { field: 'documentNumber' }),
          issueOf(EJournalIssueCode.DocumentSequenceClosed, { field: 'documentNumber' }),
        ]),
      ).toEqual([]);
    });

    it('asks for the type, the number and the date of the document', () => {
      const missing = issueOf(EJournalIssueCode.DocumentInfoMissing, {
        severity: WARNING,
        params: { missing: ['documentTypeId', 'documentNumber'] },
      });
      expect(find([missing], { documentTypeId: null, documentType: null })).toEqual([
        { ...missing, severity: ERROR },
      ]);
    });

    it('takes another document type among those in use, and keeps one out of use since', () => {
      const stopped = { code: 'UNC', isActive: false };
      const refused = (reference: string | null) =>
        issueOf(EJournalIssueCode.EntryReferenceInactive, {
          field: 'documentTypeId',
          params: { reference },
        });
      expect(find([], { savedDocumentTypeId: 'unc' })).toEqual([]);
      expect(find([], { documentType: stopped })).toEqual([]);
      expect(find([], { savedDocumentTypeId: 'unc', documentType: stopped })).toEqual([
        refused('UNC'),
      ]);
      // Not found: of no catalogue.
      expect(find([], { savedDocumentTypeId: 'unc', documentType: null })).toEqual([refused(null)]);
    });

    it('lets a reversal alone go on an account closed to entries made by hand (QT-68)', () => {
      const blocked = issueOf(EJournalIssueCode.LineAccountManualBlocked, { lineNo: 1 });
      const unusable = issueOf(EJournalIssueCode.LineAccountNotPostable, { lineNo: 2 });
      expect(find([blocked, unusable])).toEqual([blocked, unusable]);
      expect(find([blocked, unusable], { isReversal: true })).toEqual([unusable]);
    });
  });
});
