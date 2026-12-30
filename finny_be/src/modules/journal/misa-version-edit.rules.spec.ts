import { EJournalIssueCode, EJournalIssueSeverity, IJournalIssue } from '@finny/shared';
import { Prisma } from '@prisma/client';
import {
  findKeptEarlyDueLines,
  findMisaIssues,
  IMisaIssueCheck,
  putPairsInOrder,
} from './misa-version-edit.rules';

const { Error: ERROR, Warning: WARNING } = EJournalIssueSeverity;

describe('the edit of an entry in the MISA version (UC 4.18)', () => {
  describe('putPairsInOrder', () => {
    const lineOf = (lineNo: number, pairNo: number | null, account: string, debit: number) => ({
      lineNo,
      pairNo,
      account,
      debit: new Prisma.Decimal(debit),
    });

    it('puts the debit of each pair first, as the form does', () => {
      // Two pairs turned around: each line kept its place, so the credits come first.
      const turned = [
        lineOf(1, 1, '6427', 0),
        lineOf(2, 1, '331', 30),
        lineOf(3, 2, '133', 0),
        lineOf(4, 2, '331', 3),
      ];
      expect(putPairsInOrder(turned)).toEqual([
        lineOf(1, 1, '331', 30),
        lineOf(2, 1, '6427', 0),
        lineOf(3, 2, '331', 3),
        lineOf(4, 2, '133', 0),
      ]);
    });

    it('numbers the pairs from 1, in the order they come, and leaves what it was given', () => {
      const lines = [lineOf(1, 7, '112', 0), lineOf(2, 7, '331', 5), lineOf(3, 2, '111', 1)];
      expect(putPairsInOrder(lines).map(({ lineNo, pairNo }) => [lineNo, pairNo])).toEqual([
        [1, 1],
        [2, 1],
        [3, 2],
      ]);
      expect(lines.map(({ account }) => account)).toEqual(['112', '331', '111']);
    });
  });

  describe('findKeptEarlyDueLines', () => {
    const saved = {
      documentDate: '2027-02-05',
      lines: [
        { id: 'early', dueDate: '2027-01-15' },
        { id: 'late', dueDate: '2027-02-20' },
        { id: 'none', dueDate: null },
      ],
    };
    const find = (id: string | undefined, dueDate: string | null, isReversal = false) => [
      ...findKeptEarlyDueLines([{ id, lineNo: 4, dueDate }], saved, { isReversal }),
    ];

    it('finds the line that was due before the document date and still is on that day', () => {
      expect(find('early', '2027-01-15')).toEqual([4]);
    });

    it.each([
      ['its due date is another early one', 'early', '2027-01-20'],
      ['it was due after the document date', 'late', '2027-02-20'],
      ['it had no due date', 'none', '2027-01-15'],
      ['it has none', 'none', null],
      ['it is new', undefined, '2027-01-15'],
    ])('leaves out a line when %s', (_when, id, dueDate) => {
      expect(find(id, dueDate)).toEqual([]);
    });

    it('finds every line of a reversal whose due date is not typed over', () => {
      expect(find('early', '2027-01-15', true)).toEqual([4]);
      expect(find('late', '2027-02-20', true)).toEqual([4]);
      expect(find('late', '2027-02-19', true)).toEqual([]);
      expect(find('none', '2027-01-15', true)).toEqual([]);
      expect(find(undefined, '2027-01-15', true)).toEqual([]);
    });

    it('finds none while the entry had no document date', () => {
      expect(
        findKeptEarlyDueLines(
          [{ id: 'early', lineNo: 1, dueDate: '2027-01-15' }],
          { ...saved, documentDate: null },
          { isReversal: false },
        ).size,
      ).toBe(0);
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
        keptEarlyDueLines: new Set(),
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

    it('leaves a due date that was too early already, and refuses any other (9j)', () => {
      const dueTooEarly = (lineNo: number) =>
        issueOf(EJournalIssueCode.LineDueDateBeforeDocumentDate, { lineNo, field: 'dueDate' });
      expect(find([dueTooEarly(1), dueTooEarly(3)], { keptEarlyDueLines: new Set([3]) })).toEqual([
        dueTooEarly(1),
      ]);
    });
  });
});
