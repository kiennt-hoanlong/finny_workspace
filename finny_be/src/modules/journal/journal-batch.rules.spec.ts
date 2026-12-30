import { EDocumentNumberSource, EJournalBlockerCode, EJournalIssueSeverity } from '@finny/shared';
import { NumberResetCycle } from '@prisma/client';
import { toDateColumn } from '../../database/date-column';
import {
  composeCatchUpNumbers,
  documentKeyOf,
  isSequenceNumbered,
  mergeCancelBlockers,
  postingValuesOf,
  splitIntoNumberRuns,
  typedNumberOf,
} from './journal-batch.rules';
import {
  composeCycle,
  DEFAULT_ENTRY_NUMBERING,
  INumberingRule,
  INumberingYear,
} from './journal-numbering.rules';

const { System, Manual } = EDocumentNumberSource;

const yearOf = (year: number): INumberingYear => ({
  id: String(year),
  year,
  startDate: `${year}-01-01`,
  endDate: `${year}-12-31`,
});

const draftOf = (documentNumberSource: EDocumentNumberSource, documentNumber: string | null) => ({
  documentTypeId: 'pkt',
  documentDate: toDateColumn('2025-07-31'),
  documentNumberSource,
  documentNumber,
});

describe('the number of a document in a batch', () => {
  it('goes by the type and the date of the document, when it has both', () => {
    const documentDate = toDateColumn('2025-07-31');
    expect(documentKeyOf({ documentTypeId: 'pkt', documentDate })).toBe('pkt:2025-07-31');
    expect(documentKeyOf({ documentTypeId: null, documentDate })).toBeNull();
    expect(documentKeyOf({ documentTypeId: 'pkt', documentDate: null })).toBeNull();
  });

  it('is kept when someone typed it, and not when the draft only shows the next one', () => {
    expect(typedNumberOf(draftOf(Manual, ' PC-07 '))).toBe('PC-07');
    expect(typedNumberOf(draftOf(Manual, '  '))).toBeNull();
    expect(typedNumberOf(draftOf(Manual, null))).toBeNull();
    expect(typedNumberOf(draftOf(System, 'PKT-2025-00009'))).toBeNull();
  });

  it('comes from a sequence only where a rule numbers the day, if Finny can give one', () => {
    const covered = { rule: DEFAULT_ENTRY_NUMBERING };
    const caughtUp = { rule: null };
    const gives = { givesDocumentNumbers: true };
    const keeps = { givesDocumentNumbers: false };
    expect(isSequenceNumbered(draftOf(System, null), covered, gives)).toBe(true);
    expect(isSequenceNumbered(draftOf(System, null), covered, keeps)).toBe(true);
    // QT-10 k: no rule before 2027. Without a number of Finny's the draft is refused, not numbered.
    expect(isSequenceNumbered(draftOf(System, null), caughtUp, gives)).toBe(false);
    expect(isSequenceNumbered(draftOf(System, null), caughtUp, keeps)).toBe(true);
  });

  it('comes from it too for a pay whose document was moved to a day a rule numbers', () => {
    const covered = { rule: DEFAULT_ENTRY_NUMBERING };
    const gives = { givesDocumentNumbers: true };
    expect(isSequenceNumbered(draftOf(Manual, null), covered, gives)).toBe(true);
    expect(isSequenceNumbered(draftOf(Manual, null), { rule: null }, gives)).toBe(false);
    expect(isSequenceNumbered(draftOf(Manual, 'PC-07'), covered, gives)).toBe(false);
    // A file that gives its own numbers and left this one out: the draft is refused.
    expect(
      isSequenceNumbered(draftOf(Manual, null), covered, { givesDocumentNumbers: false }),
    ).toBe(false);
  });

  it('goes on from the last one, passing over those typed', () => {
    const cycle = composeCycle(null, '2025-07-31', yearOf(2025));
    const typed = new Set(['PKT-2025-00004', 'PC-07']);
    expect(composeCatchUpNumbers(3, cycle, 2, typed)).toEqual([
      'PKT-2025-00003',
      'PKT-2025-00005',
      'PKT-2025-00006',
    ]);
    expect(composeCatchUpNumbers(0, cycle, 2, typed)).toEqual([]);
  });
});

describe('splitIntoNumberRuns (D-04)', () => {
  const runsOf = (days: readonly string[], rule: INumberingRule = DEFAULT_ENTRY_NUMBERING) =>
    splitIntoNumberRuns(days, (postingDate) => ({
      postingDate,
      lookup: { rule, fiscalYear: yearOf(Number(postingDate.slice(0, 4))), voucherTypeName: null },
    })).map(({ postingDate, drafts }) => [postingDate, drafts]);

  it('keeps the drafts of a year together, in their order, whatever their days', () => {
    expect(runsOf(['2025-08-31', '2025-07-31', '2025-08-01'])).toEqual([
      ['2025-08-31', ['2025-08-31', '2025-07-31', '2025-08-01']],
    ]);
    expect(runsOf([])).toEqual([]);
  });

  it('cuts where the counter changes, and again when it comes back', () => {
    expect(runsOf(['2025-07-31', '2026-01-31', '2026-02-28', '2025-08-31'])).toEqual([
      ['2025-07-31', ['2025-07-31']],
      ['2026-01-31', ['2026-01-31', '2026-02-28']],
      ['2025-08-31', ['2025-08-31']],
    ]);
  });

  it('cuts by month too when the numbers print it', () => {
    const monthly: INumberingRule = {
      ...DEFAULT_ENTRY_NUMBERING,
      id: 'rule',
      pattern: '{PREFIX}-{YYYY}{MM}-{SEQ}',
      resetCycle: NumberResetCycle.YEARLY,
    };
    expect(runsOf(['2025-07-01', '2025-07-31', '2025-08-31'], monthly)).toEqual([
      ['2025-07-01', ['2025-07-01', '2025-07-31']],
      ['2025-08-31', ['2025-08-31']],
    ]);
  });
});

describe('postingValuesOf (QT-05, QT-13)', () => {
  const catalogues = {
    partners: new Map([['sh', { code: 'DT00150' }]]),
    expenseItems: new Map([
      ['tv', { isDeductible: false, isProjectCost: false }],
      ['duan', { isDeductible: true, isProjectCost: true }],
    ]),
    projectSubItems: new Map([['qt', { isDeductible: false }]]),
  };

  it('keeps the code of the partner and whether the cost counts, as they stand', () => {
    const valuesOf = (
      partnerId: string | null,
      expenseItemId: string | null,
      projectItemId: string | null = null,
    ) => postingValuesOf({ partnerId, expenseItemId, projectItemId }, catalogues);

    expect(valuesOf('sh', 'tv')).toEqual({
      partnerCodeAtPosting: 'DT00150',
      deductibleAtPosting: false,
    });
    expect(valuesOf(null, 'duan', 'qt')).toEqual({
      partnerCodeAtPosting: null,
      deductibleAtPosting: false,
    });
    expect(valuesOf(null, null)).toEqual({
      partnerCodeAtPosting: null,
      deductibleAtPosting: null,
    });
  });
});

describe('mergeCancelBlockers (UC 4.16 7a, 7c)', () => {
  const blocker = (code: EJournalBlockerCode, params: Record<string, string>) => ({
    code,
    severity: EJournalIssueSeverity.Error,
    params,
  });
  const locked = (period: string) => blocker(EJournalBlockerCode.PeriodLocked, { period });

  it('says each locked period once, in the order of the calendar, then the other reasons', () => {
    const sourced = blocker(EJournalBlockerCode.HasSourceDocument, {});
    expect(
      mergeCancelBlockers([
        { entryId: 'a', entryNumber: 'BT-2025-00001', blockers: [locked('2025-08')] },
        { entryId: 'b', entryNumber: 'BT-2025-00002', blockers: [locked('2025-07'), sourced] },
        { entryId: 'c', entryNumber: 'BT-2025-00003', blockers: [locked('2025-08')] },
        { entryId: 'd', entryNumber: 'BT-2025-00004', blockers: [] },
      ]),
    ).toEqual([
      locked('2025-07'),
      locked('2025-08'),
      { ...sourced, entryId: 'b', params: { entryNumber: 'BT-2025-00002' } },
    ]);
  });

  it('says nothing when nothing keeps an entry', () => {
    expect(mergeCancelBlockers([])).toEqual([]);
  });
});
