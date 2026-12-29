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
  findBlankFields,
  findReversalDateIssues,
  findReverseBlockers,
  IAmendFacts,
} from './journal-amend.rules';
import { IPostingPeriod } from './ledger-catalog.service';

const { Error: ERROR, Warning: WARNING } = EJournalIssueSeverity;

const year = { id: 'fy-2027', year: 2027, isOpen: true, statementsIssuedOn: null };
const nextYear = { ...year, id: 'fy-2028', year: 2028 };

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
        kind: EJournalEntryKind.Reversal,
        period: { ...periodOf(1, false), fiscalYear: issued },
        hasSourceDocument: true,
      });
      const posted = { ...everything, status: EJournalEntryStatus.Posted };
      const normal = { ...posted, kind: EJournalEntryKind.Normal };
      const unlocked = { ...normal, period: { ...january, fiscalYear: issued } };
      const notIssued = { ...unlocked, period: january };

      expect([everything, posted, normal, unlocked, notIssued].map(findAmendBlockers)).toEqual([
        [{ code: EJournalBlockerCode.StatusNotPosted, severity: ERROR }],
        [{ code: EJournalBlockerCode.KindNotNormal, severity: ERROR }],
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

    it('lets an open posted entry be amended', () => {
      expect(findAmendBlockers(facts())).toEqual([]);
      // Left from before v0.4.0: it can only be deleted, so it stands in nobody's way here.
      expect(findAmendBlockers(facts({ pendingReversalId: 'r-1' }))).toEqual([]);
    });
  });

  describe('findReverseBlockers', () => {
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
      fiscalYear: { id: year.id, year: 2027 },
      newPeriod: february,
      documentCycleKey: '2027-01',
      newCycleKey: '2027-01',
    };

    it('lets the dates move inside the year and the cycle', () => {
      expect(findAmendLimits(limits)).toEqual([]);
    });

    it('refuses another fiscal year and another numbering cycle at their fields', () => {
      expect(
        findAmendLimits({
          ...limits,
          newPeriod: { ...february, fiscalYear: { ...year, id: 'fy-2028', year: 2028 } },
          newCycleKey: '2027-02',
        }),
      ).toEqual([
        {
          code: EJournalBlockerCode.PostingDateOtherFiscalYear,
          severity: ERROR,
          field: 'postingDate',
          params: { fiscalYear: 2027 },
        },
        {
          code: EJournalBlockerCode.DocumentDateOtherCycle,
          severity: ERROR,
          field: 'documentDate',
          params: { cycleKey: '2027-01' },
        },
      ]);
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
    it('refuses everything a posting refuses, but the kept number and a kept partner', () => {
      const issues = findAmendIssues(
        [
          {
            code: EJournalIssueCode.DocumentNumberDuplicate,
            severity: WARNING,
            field: 'documentNumber',
          },
          {
            code: EJournalIssueCode.LineReferenceInactive,
            severity: ERROR,
            lineNo: 3,
            field: 'partnerId',
          },
          {
            code: EJournalIssueCode.LineReferenceInactive,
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
        new Set([3]),
      );
      expect(issues).toEqual([
        {
          code: EJournalIssueCode.LineReferenceInactive,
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
          new Set(),
        ),
      ).toEqual([]);
    });
  });

  it('finds the blank texts a correction needs', () => {
    expect(findBlankFields({ reason: '  ', reversalBasis: 'Biên bản', note: undefined })).toEqual([
      'reason',
      'note',
    ]);
  });
});
