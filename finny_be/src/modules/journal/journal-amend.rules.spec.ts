import {
  EJournalBlockerCode,
  EJournalEntryKind,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
} from '@finny/shared';
import {
  composeAmendCheck,
  composeOpenRange,
  composeReversalDescription,
  findAmendBlockers,
  findAmendIssues,
  findAmendLimits,
  findCancelBlockers,
  findReversalDateIssues,
  findReverseBlockers,
  IAmendFacts,
  mergeAmendIssues,
} from './journal-amend.rules';
import { IPostingPeriod } from './ledger-catalog.service';

const { Error: ERROR, Warning: WARNING } = EJournalIssueSeverity;

const year = {
  id: 'fy-2027',
  year: 2027,
  endDate: '2027-12-31',
  isOpen: true,
  statementsIssuedOn: null,
};
const nextYear = { ...year, id: 'fy-2028', year: 2028, endDate: '2028-12-31' };

const periodOf = (month: number, isOpen = true, fiscalYear = year): IPostingPeriod => {
  const mm = String(month).padStart(2, '0');
  return {
    id: `p-${fiscalYear.year}-${mm}`,
    startDate: `${fiscalYear.year}-${mm}-01`,
    endDate: `${fiscalYear.year}-${mm}-28`,
    isOpen,
    fiscalYear,
  };
};

const january = periodOf(1);
const february = periodOf(2);

const facts = (over: Partial<IAmendFacts> = {}): IAmendFacts => ({
  status: EJournalEntryStatus.Posted,
  kind: EJournalEntryKind.Normal,
  hasSourceDocument: false,
  period: january,
  postingDate: '2027-01-15',
  originalDate: null,
  takenNumber: null,
  cancelledImport: null,
  paidAgain: null,
  pendingReversalId: null,
  yearPeriods: [january, february],
  reversalPeriods: { fiscalYear: year, periods: [january, february] },
  ...over,
});

describe('journal amend rules (QT-21, QT-24.1, QT-25, QT-63)', () => {
  describe('findAmendBlockers', () => {
    it('gives one reason, the first in the order of UC 4.5 (1b, then 1c)', () => {
      const issued = { ...year, statementsIssuedOn: '2028-03-01' };
      const everything = facts({
        status: EJournalEntryStatus.Cancelled,
        period: { ...periodOf(1, false), fiscalYear: issued },
        hasSourceDocument: true,
      });
      const posted = { ...everything, status: EJournalEntryStatus.Posted };
      const unlocked = { ...posted, period: { ...january, fiscalYear: issued } };
      const notIssued = { ...unlocked, period: january };

      expect([everything, posted, unlocked, notIssued].map(findAmendBlockers)).toEqual([
        [{ code: EJournalBlockerCode.StatusNotPosted, severity: ERROR }],
        // The period as YYYY-MM (chốt 6a A4).
        [
          {
            code: EJournalBlockerCode.PeriodLocked,
            severity: ERROR,
            params: { period: '2027-01' },
          },
        ],
        [
          {
            code: EJournalBlockerCode.FinancialStatementsIssued,
            severity: ERROR,
            params: { fiscalYear: 2027 },
          },
        ],
        [{ code: EJournalBlockerCode.HasSourceDocument, severity: ERROR }],
      ]);
    });

    it('does not mind the financial statements of a year entered after the fact (UC 4.16)', () => {
      const issuedIn = (over: Partial<IPostingPeriod['fiscalYear']>, isOpen = true) =>
        facts({
          period: {
            ...january,
            isOpen,
            fiscalYear: { ...year, statementsIssuedOn: '2026-03-31', ...over },
          },
        });
      const caughtUp = { id: 'fy-2025', year: 2025, endDate: '2025-12-31' };
      const last = { id: 'fy-2026', year: 2026, endDate: '2026-12-31' };
      // From 01/07/2026 to 30/06/2027: it is kept as the work happens from 01/2027 on.
      const across = { id: 'fy-2026', year: 2026, endDate: '2027-06-30' };

      expect(findAmendBlockers(issuedIn(caughtUp))).toEqual([]);
      expect(findAmendBlockers(issuedIn(last))).toEqual([]);
      expect(findAmendBlockers(issuedIn(caughtUp, false))).toEqual([
        expect.objectContaining({ code: EJournalBlockerCode.PeriodLocked }),
      ]);
      expect(findAmendBlockers(issuedIn(across))).toEqual([
        {
          code: EJournalBlockerCode.FinancialStatementsIssued,
          severity: ERROR,
          params: { fiscalYear: 2026 },
        },
      ]);
    });

    it('lets an open posted entry be amended, whatever its kind (1d)', () => {
      expect(
        Object.values(EJournalEntryKind).map((kind) => findAmendBlockers(facts({ kind }))),
      ).toEqual(Object.values(EJournalEntryKind).map(() => []));
      // Left from before v0.4.0: it can only be deleted, so it stands in nobody's way here.
      expect(findAmendBlockers(facts({ pendingReversalId: 'r-1' }))).toEqual([]);
    });
  });

  describe('findCancelBlockers', () => {
    const takenNumber = {
      documentNumber: 'UNC-0125',
      entryNumber: 'BT-2027-00010',
      holderNumber: 'BT-2027-00012',
    };

    it('keeps a reversal whose original cannot come back with its number', () => {
      expect(findCancelBlockers(facts({ takenNumber }))).toEqual([
        { code: EJournalBlockerCode.OriginalNumberTaken, severity: ERROR, params: takenNumber },
      ]);
      expect(findCancelBlockers(facts())).toEqual([]);
    });

    it('keeps a reversal whose original has no payroll import to come back to', () => {
      const cancelledImport = { entryNumber: 'BT-2025-00001', salaryMonth: '2025-07' };
      expect(findCancelBlockers(facts({ cancelledImport }))).toEqual([
        {
          code: EJournalBlockerCode.OriginalImportCancelled,
          severity: ERROR,
          params: cancelledImport,
        },
      ]);
      expect(findAmendBlockers(facts({ cancelledImport }))).toEqual([]);
    });

    it('keeps a reversal whose original is of an import of entries cancelled since (d11 e)', () => {
      const cancelledImport = { entryNumber: 'BT-2025-00010', fileName: 'so-nhat-ky-chung.xlsx' };
      expect(findCancelBlockers(facts({ cancelledImport }))).toEqual([
        {
          code: EJournalBlockerCode.OriginalEntryImportCancelled,
          severity: ERROR,
          params: cancelledImport,
        },
      ]);
    });

    it('keeps a reversal whose original would pay somebody twice for a month', () => {
      const paidAgain = {
        entryNumber: 'BT-2025-00001',
        salaryMonth: '2025-07',
        holderId: 'bt-4',
        holderStatus: EJournalEntryStatus.Posted,
        holderNumber: 'BT-2025-00004',
        holderDate: '2025-07-31',
      };
      expect(findCancelBlockers(facts({ paidAgain }))).toEqual([
        { code: EJournalBlockerCode.OriginalPaidAgain, severity: ERROR, params: paidAgain },
      ]);
      // The number names the entry that is in the way.
      expect(findCancelBlockers(facts({ paidAgain, takenNumber }))).toEqual([
        expect.objectContaining({ code: EJournalBlockerCode.OriginalNumberTaken }),
      ]);
      expect(findAmendBlockers(facts({ paidAgain }))).toEqual([]);
    });

    it('says what stops an amendment first, and gives one reason', () => {
      expect(findCancelBlockers(facts({ takenNumber, period: periodOf(1, false) }))).toEqual([
        expect.objectContaining({ code: EJournalBlockerCode.PeriodLocked }),
      ]);
    });
  });

  describe('findReverseBlockers', () => {
    it('does not turn a reversal around in its turn: cancelling it gives the original back', () => {
      expect(findReverseBlockers(facts({ kind: EJournalEntryKind.Reversal }))).toEqual([
        { code: EJournalBlockerCode.KindNotNormal, severity: ERROR },
      ]);
    });

    it('does not mind the locked period of the original', () => {
      expect(findReverseBlockers(facts({ period: periodOf(1, false) }))).toEqual([]);
    });

    it('leads to the reversal left as a draft before they were posted at once, and to no more', () => {
      const pending = facts({ pendingReversalId: 'r-1', hasSourceDocument: true });
      expect(findReverseBlockers(pending)).toEqual([
        {
          code: EJournalBlockerCode.PendingReversalDraft,
          severity: ERROR,
          params: { reversalEntryId: 'r-1' },
        },
      ]);
    });

    it('names the year and its last period when the year has no open period', () => {
      const periods = [periodOf(1, false), periodOf(2, false)];
      expect(
        findReverseBlockers(facts({ reversalPeriods: { fiscalYear: year, periods } })),
      ).toEqual([
        {
          code: EJournalBlockerCode.ReversalYearHasNoOpenPeriod,
          severity: ERROR,
          params: { fiscalYear: 2027, lastPeriod: '2027-02' },
        },
      ]);
    });

    it('counts no period that ended before the original (1k)', () => {
      const reversalPeriods = { fiscalYear: year, periods: [january, periodOf(2, false)] };
      expect(findReverseBlockers(facts({ postingDate: '2027-01-28', reversalPeriods }))).toEqual(
        [],
      );
      expect(findReverseBlockers(facts({ postingDate: '2027-02-01', reversalPeriods }))).toEqual([
        expect.objectContaining({ code: EJournalBlockerCode.ReversalYearHasNoOpenPeriod }),
      ]);
    });

    it('names the last period of the company once the statements of the year are issued', () => {
      const periods = [periodOf(2, false), periodOf(1, false, nextYear)];
      expect(
        findReverseBlockers(facts({ reversalPeriods: { fiscalYear: null, periods } })),
      ).toEqual([expect.objectContaining({ params: { fiscalYear: 2028, lastPeriod: '2028-01' } })]);
    });
  });

  describe('composeAmendCheck', () => {
    it('gives the open days of the year, and no range for what is refused', () => {
      const check = composeAmendCheck(facts({ period: periodOf(1, false) }));
      expect(check).toMatchObject({
        amend: { allowed: false },
        cancel: { allowed: false },
        reverse: { allowed: true, blockers: [] },
        amendPostingDateRange: null,
        reversalPostingDateRange: { from: '2027-01-15', to: '2027-02-28' },
      });
    });

    it('lets the number of the original stop the cancellation of a reversal, not its amendment', () => {
      const takenNumber = {
        documentNumber: 'UNC-0125',
        entryNumber: 'BT-2027-00010',
        holderNumber: 'BT-2027-00012',
      };
      const check = composeAmendCheck(facts({ kind: EJournalEntryKind.Reversal, takenNumber }));
      expect(check).toMatchObject({
        amend: { allowed: true, blockers: [] },
        cancel: { allowed: false, blockers: [{ params: takenNumber }] },
        reverse: { allowed: false },
      });
    });

    it('lets an amendment move a reversal no earlier than its original (1k)', () => {
      const rangeFrom = (originalDate: string, periods = [january, february]) =>
        composeAmendCheck(
          facts({ kind: EJournalEntryKind.Reversal, originalDate, yearPeriods: periods }),
        ).amendPostingDateRange;
      expect(rangeFrom('2027-01-20')).toEqual({ from: '2027-01-20', to: '2027-02-28' });
      // An original of an earlier year holds nothing back.
      expect(rangeFrom('2026-12-31')).toEqual({ from: '2027-01-01', to: '2027-02-28' });
      expect(rangeFrom('2027-01-20', [periodOf(1, false), february])).toEqual({
        from: '2027-02-01',
        to: '2027-02-28',
      });
    });

    it('starts the days of a reversal at the first open one after its original', () => {
      const rangeWith = (periods: IPostingPeriod[]) =>
        composeAmendCheck(facts({ reversalPeriods: { fiscalYear: null, periods } }))
          .reversalPostingDateRange;
      expect(rangeWith([periodOf(1, false), february, periodOf(1, true, nextYear)])).toEqual({
        from: '2027-02-01',
        to: '2028-01-28',
      });
      expect(rangeWith([periodOf(1, false)])).toBeNull();
    });

    it('runs from the first open period to the last one', () => {
      expect(composeOpenRange([periodOf(1, false), february, periodOf(3)])).toEqual({
        from: '2027-02-01',
        to: '2027-03-28',
      });
      expect(composeOpenRange([periodOf(1, false)])).toBeNull();
    });

    it('cuts the end of the description of the original at 255 characters', () => {
      expect(composeReversalDescription('BT-2027-00010', 'Tiền thuê văn phòng tháng 1')).toBe(
        'Đảo BT-2027-00010: Tiền thuê văn phòng tháng 1',
      );
      const head = 'Đảo BT-2027-00001: ';
      const kept = 'x'.repeat(255 - head.length);
      expect(composeReversalDescription('BT-2027-00001', kept)).toBe(`${head}${kept}`);
      expect(composeReversalDescription('BT-2027-00001', `${kept}yz`)).toBe(`${head}${kept}`);
    });
  });

  describe('findAmendLimits (QT-63)', () => {
    const limits = {
      postingDate: '2027-02-05',
      newPeriod: february,
      fiscalYear: { id: year.id, year: 2027 },
      originalDate: null,
      documentDate: '2027-01-15',
      documentNumber: 'PKT-2027-01-0002',
      documentCycleKey: '2027-01',
      newCycleKey: '2027-01',
    };
    const inNextYear = { postingDate: '2028-02-05', newPeriod: periodOf(2, true, nextYear) };

    it('lets the dates move inside the year and the cycle', () => {
      expect(findAmendLimits(limits)).toEqual([]);
    });

    it('refuses another fiscal year and another numbering cycle at their fields', () => {
      expect(
        findAmendLimits({
          ...limits,
          ...inNextYear,
          documentDate: '2027-02-01',
          newCycleKey: '2027-02',
        }),
      ).toEqual([
        {
          code: EJournalBlockerCode.PostingDateOtherFiscalYear,
          severity: ERROR,
          field: 'postingDate',
          params: { fiscalYear: 2027, date: '2028-02-05' },
        },
        {
          code: EJournalBlockerCode.DocumentDateOtherCycle,
          severity: ERROR,
          field: 'documentDate',
          params: {
            cycleKey: '2027-01',
            date: '2027-02-01',
            documentNumber: 'PKT-2027-01-0002',
          },
        },
      ]);
    });

    it('leaves a date of no period, or no document date, to the checks of a posting', () => {
      expect(
        findAmendLimits({ ...limits, newPeriod: null, documentDate: null, newCycleKey: null }),
      ).toEqual([]);
    });

    it('tells a reversal of another numbering cycle at its posting date, the only one it has', () => {
      const moved = {
        ...limits,
        originalDate: '2027-01-15',
        documentDate: '2027-02-05',
        newCycleKey: '2027-02',
      };
      expect(findAmendLimits(moved)).toEqual([
        {
          code: EJournalBlockerCode.DocumentDateOtherCycle,
          severity: ERROR,
          field: 'postingDate',
          params: {
            cycleKey: '2027-01',
            date: '2027-02-05',
            documentNumber: 'PKT-2027-01-0002',
          },
        },
      ]);
      // One sentence for the date: the year says more than the cycle.
      expect(findAmendLimits({ ...moved, ...inNextYear }).map(({ code }) => code)).toEqual([
        EJournalBlockerCode.PostingDateOtherFiscalYear,
      ]);
    });

    it('holds a reversal from the day of its original on (4e), told before the year', () => {
      const dayOf = (postingDate: string) => ({
        ...limits,
        originalDate: '2027-02-05',
        postingDate,
      });
      const tooEarly = [
        {
          code: EJournalBlockerCode.ReversalDateBeforeOriginal,
          severity: ERROR,
          field: 'postingDate',
          params: { originalDate: '2027-02-05' },
        },
      ];
      expect(findAmendLimits(dayOf('2027-02-05'))).toEqual([]);
      expect(findAmendLimits(dayOf('2027-02-04'))).toEqual(tooEarly);
      const lastYear = { ...year, id: 'fy-2026', year: 2026 };
      expect(
        findAmendLimits({ ...dayOf('2026-12-31'), newPeriod: periodOf(12, true, lastYear) }),
      ).toEqual(tooEarly);
    });
  });

  describe('findReversalDateIssues (chốt 6a A9)', () => {
    it('refuses a date before the original, whatever its period (1k)', () => {
      const asked = { period: periodOf(1, false), issue: null };
      expect(findReversalDateIssues(asked, '2027-01-14', facts())).toEqual([
        {
          code: EJournalBlockerCode.ReversalDateBeforeOriginal,
          severity: ERROR,
          field: 'postingDate',
          params: { originalDate: '2027-01-15' },
        },
      ]);
    });

    it('refuses a locked period at postingDate, as YYYY-MM', () => {
      expect(
        findReversalDateIssues({ period: periodOf(1, false), issue: null }, '2027-01-20', facts()),
      ).toEqual([
        {
          code: EJournalIssueCode.PeriodNotOpen,
          severity: ERROR,
          field: 'postingDate',
          params: { period: '2027-01' },
        },
      ]);
    });

    it('refuses a date without a period, and one of another year', () => {
      const missing = { period: null, issue: EJournalIssueCode.PeriodNotFound } as const;
      expect(findReversalDateIssues(missing, '2030-01-01', facts())).toEqual([
        expect.objectContaining({ code: EJournalIssueCode.PeriodNotFound, field: 'postingDate' }),
      ]);
      const otherYear = { period: periodOf(2, true, nextYear), issue: null };
      expect(findReversalDateIssues(otherYear, '2028-02-01', facts())).toEqual([
        {
          code: EJournalBlockerCode.ReversalDateOtherFiscalYear,
          severity: ERROR,
          field: 'postingDate',
          params: { fiscalYear: 2027 },
        },
      ]);
    });

    it('takes an open period of the year, from the day of the original on', () => {
      const asked = { period: january, issue: null };
      expect(findReversalDateIssues(asked, '2027-01-15', facts())).toEqual([]);
      expect(
        findReversalDateIssues({ period: february, issue: null }, '2027-02-05', facts()),
      ).toEqual([]);
    });

    it('takes an open period of any year once the statements of the original are issued', () => {
      const issued = facts({ reversalPeriods: { fiscalYear: null, periods: [] } });
      const asked = { period: periodOf(2, true, nextYear), issue: null };
      expect(findReversalDateIssues(asked, '2028-02-01', issued)).toEqual([]);
    });
  });

  describe('findAmendIssues (5.4 step 4)', () => {
    const normal = { isReversal: false, keptEarlyDueLines: new Set<number>() };

    it('refuses everything a posting refuses, but the kept number', () => {
      const issues = findAmendIssues(
        [
          {
            code: EJournalIssueCode.DocumentSequenceClosed,
            severity: ERROR,
            field: 'documentNumber',
          },
          {
            code: EJournalIssueCode.LinePartyRequired,
            severity: WARNING,
            lineNo: 4,
            field: 'partnerId',
          },
          {
            code: EJournalIssueCode.DocumentInfoMissing,
            severity: WARNING,
            params: { missing: ['documentDate', 'documentNumber'] },
          },
        ],
        normal,
      );
      expect(issues).toEqual([
        {
          code: EJournalIssueCode.LinePartyRequired,
          severity: ERROR,
          lineNo: 4,
          field: 'partnerId',
        },
        {
          code: EJournalIssueCode.DocumentInfoMissing,
          severity: ERROR,
          params: { missing: ['documentDate'] },
        },
      ]);
    });

    it('refuses partners the kept number cannot be used for (QT-09 c)', () => {
      const repeated = {
        code: EJournalIssueCode.DocumentNumberDuplicate,
        field: 'documentNumber',
        params: { cycleKey: '2027' },
      };
      expect(findAmendIssues([{ ...repeated, severity: WARNING }], normal)).toEqual([
        { ...repeated, severity: ERROR },
      ]);
    });

    it('drops a missing document number alone', () => {
      expect(
        findAmendIssues(
          [
            {
              code: EJournalIssueCode.DocumentInfoMissing,
              severity: WARNING,
              params: { missing: ['documentNumber'] },
            },
          ],
          normal,
        ),
      ).toEqual([]);
    });

    it('does not hold the level "Chặn" of an account against a reversal (QT-68)', () => {
      const blocked = {
        code: EJournalIssueCode.LineAccountManualBlocked,
        severity: ERROR,
        lineNo: 1,
        field: 'accountId',
      };
      expect(findAmendIssues([blocked], normal)).toEqual([blocked]);
      expect(findAmendIssues([blocked], { ...normal, isReversal: true })).toEqual([]);
    });

    it('lets a line keep a due date that was before the document date already (9j)', () => {
      const dueTooEarly = (lineNo: number) => ({
        code: EJournalIssueCode.LineDueDateBeforeDocumentDate,
        severity: WARNING,
        lineNo,
        field: 'dueDate',
      });
      expect(
        findAmendIssues([dueTooEarly(1), dueTooEarly(3)], {
          ...normal,
          keptEarlyDueLines: new Set([3]),
        }),
      ).toEqual([{ ...dueTooEarly(1), severity: ERROR }]);
    });
  });

  describe('mergeAmendIssues (UC 4.5 step 4)', () => {
    it('tells everything at once, a date out of its limits once', () => {
      const limit = {
        code: EJournalBlockerCode.PostingDateOtherFiscalYear,
        severity: ERROR,
        field: 'postingDate',
        params: { fiscalYear: 2027, date: '2026-12-31' },
      };
      const locked = {
        code: EJournalIssueCode.PeriodNotOpen,
        severity: ERROR,
        field: 'postingDate',
        params: { period: '2026-12' },
      };
      const unbalanced = { code: EJournalIssueCode.EntryUnbalanced, severity: ERROR };
      const line = {
        code: EJournalIssueCode.LinePartyRequired,
        severity: ERROR,
        lineNo: 2,
        field: 'partnerId',
      };

      const merged = mergeAmendIssues([limit], [line, locked, unbalanced]);
      expect(merged).toHaveLength(3);
      expect(merged).toEqual(expect.arrayContaining([limit, line, unbalanced]));
      expect(mergeAmendIssues([], [locked])).toEqual([locked]);
    });
  });
});
