import {
  EJournalBlockerCode,
  EJournalEntryKind,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  JOURNAL_DESCRIPTION_MAX_LENGTH,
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

const periodOf = (month: number, isOpen = true): IPostingPeriod => {
  const mm = String(month).padStart(2, '0');
  return {
    id: `p-${mm}`,
    startDate: `2027-${mm}-01`,
    endDate: `2027-${mm}-28`,
    isOpen,
    fiscalYear: year,
  };
};

const january = periodOf(1);
const february = periodOf(2);

const facts = (over: Partial<IAmendFacts> = {}): IAmendFacts => ({
  status: EJournalEntryStatus.Posted,
  kind: EJournalEntryKind.Normal,
  hasSourceDocument: false,
  period: january,
  pendingReversalId: null,
  yearPeriods: [january, february],
  reversalYear: { id: year.id, year: 2027, periods: [january, february] },
  ...over,
});

describe('journal amend rules (QT-21, QT-24.1, QT-25, QT-63)', () => {
  describe('findAmendBlockers', () => {
    it('gives only the status and the kind when the entry is not a posted normal one', () => {
      expect(
        findAmendBlockers(
          facts({
            status: EJournalEntryStatus.Cancelled,
            kind: EJournalEntryKind.Reversal,
            period: periodOf(1, false),
          }),
        ),
      ).toEqual([
        { code: EJournalBlockerCode.StatusNotPosted, severity: ERROR },
        { code: EJournalBlockerCode.KindNotNormal, severity: ERROR },
      ]);
    });

    it('gives every other reason at once, the period as YYYY-MM (chốt 6a A4)', () => {
      const issued = { ...year, statementsIssuedOn: '2028-03-01' };
      expect(
        findAmendBlockers(
          facts({
            period: { ...periodOf(1, false), fiscalYear: issued },
            pendingReversalId: 'r-1',
            hasSourceDocument: true,
          }),
        ),
      ).toEqual([
        {
          code: EJournalBlockerCode.PendingReversalDraft,
          severity: ERROR,
          params: { reversalEntryId: 'r-1' },
        },
        { code: EJournalBlockerCode.PeriodLocked, severity: ERROR, params: { period: '2027-01' } },
        {
          code: EJournalBlockerCode.FinancialStatementsIssued,
          severity: ERROR,
          params: { fiscalYear: 2027 },
        },
        { code: EJournalBlockerCode.HasSourceDocument, severity: ERROR },
      ]);
    });

    it('lets an open posted entry be amended', () => {
      expect(findAmendBlockers(facts())).toEqual([]);
    });
  });

  describe('findReverseBlockers', () => {
    it('does not mind the locked period of the original', () => {
      expect(findReverseBlockers(facts({ period: periodOf(1, false) }))).toEqual([]);
    });

    it('names the year and its last period when the year has no open period', () => {
      const locked = [periodOf(1, false), periodOf(2, false)];
      expect(
        findReverseBlockers(facts({ reversalYear: { id: year.id, year: 2027, periods: locked } })),
      ).toEqual([
        {
          code: EJournalBlockerCode.ReversalYearHasNoOpenPeriod,
          severity: ERROR,
          params: { fiscalYear: 2027, lastPeriod: '2027-02' },
        },
      ]);
    });

    it('names December when the company has no year holding today', () => {
      expect(
        findReverseBlockers(facts({ reversalYear: { id: null, year: 2029, periods: [] } })),
      ).toEqual([expect.objectContaining({ params: { fiscalYear: 2029, lastPeriod: '2029-12' } })]);
    });
  });

  describe('composeAmendCheck', () => {
    it('gives the open days of the year, and no range for what is refused', () => {
      const check = composeAmendCheck(facts({ period: periodOf(1, false) }), {
        entryNumber: 'BT-2027-00005',
        description: 'Doanh thu tư vấn Orbis tháng 01/2027',
      });
      expect(check).toMatchObject({
        amend: { allowed: false },
        cancel: { allowed: false },
        reverse: { allowed: true, blockers: [] },
        amendPostingDateRange: null,
        reversalPostingDateRange: { from: '2027-01-01', to: '2027-02-28' },
        reversalDescription: 'Đảo bút toán BT-2027-00005: Doanh thu tư vấn Orbis tháng 01/2027',
      });
    });

    it('runs from the first open period to the last one', () => {
      expect(composeOpenRange([periodOf(1, false), february, periodOf(3)])).toEqual({
        from: '2027-02-01',
        to: '2027-03-28',
      });
      expect(composeOpenRange([periodOf(1, false)])).toBeNull();
    });

    it('cuts the description of the reversal to the length of the column', () => {
      const text = composeReversalDescription('BT-2027-00001', 'x'.repeat(600));
      expect(text).toHaveLength(JOURNAL_DESCRIPTION_MAX_LENGTH);
      expect(text.startsWith('Đảo bút toán BT-2027-00001: ')).toBe(true);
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
    const target = { id: year.id, year: 2027, periods: [january, february] };

    it('refuses a locked period at postingDate, as YYYY-MM', () => {
      expect(
        findReversalDateIssues({ period: periodOf(1, false), issue: null }, '2027-01-20', target),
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
      expect(findReversalDateIssues(missing, '2030-01-01', target)).toEqual([
        expect.objectContaining({ code: EJournalIssueCode.PeriodNotFound, field: 'postingDate' }),
      ]);
      const otherYear = { ...february, fiscalYear: { ...year, id: 'fy-2028' } };
      expect(
        findReversalDateIssues({ period: otherYear, issue: null }, '2028-02-01', target),
      ).toEqual([
        expect.objectContaining({ code: EJournalBlockerCode.PostingDateOtherFiscalYear }),
      ]);
    });

    it('takes an open period of the year', () => {
      expect(
        findReversalDateIssues({ period: february, issue: null }, '2027-02-05', target),
      ).toEqual([]);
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
