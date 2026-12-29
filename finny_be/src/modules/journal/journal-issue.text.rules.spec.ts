import {
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalEntryLineInput,
  JOURNAL_DESCRIPTION_MAX_LENGTH,
  JOURNAL_LINE_DESCRIPTION_MAX_LENGTH,
} from '@finny/shared';
import { findTextIssues } from './journal-issue.text.rules';

const { Error: ERROR } = EJournalIssueSeverity;

const lineOf = (
  description: string | null,
  pairNo: number | null = null,
): IJournalEntryLineInput => ({
  pairNo,
  accountId: 'account',
  debit: 500_000,
  credit: 0,
  description,
  partnerId: null,
  employeeId: null,
  departmentId: null,
  expenseItemId: null,
  projectId: null,
  projectItemId: null,
  fundSourceId: null,
  dueDate: null,
  foreignAmount: null,
  rateType: null,
});

describe('findTextIssues (MSG-CHUNG-21, BA-Q-089)', () => {
  it('takes texts as long as their boxes, and lines without one', () => {
    expect(
      findTextIssues({
        description: 'ữ'.repeat(JOURNAL_DESCRIPTION_MAX_LENGTH),
        lines: [lineOf('ữ'.repeat(JOURNAL_LINE_DESCRIPTION_MAX_LENGTH)), lineOf(null)],
      }),
    ).toEqual([]);
  });

  it('refuses one character more, at the entry and at each line that has it', () => {
    expect(findTextIssues({ description: 'a'.repeat(256), lines: [lineOf('Tiền điện')] })).toEqual([
      {
        code: EJournalIssueCode.EntryTextTooLong,
        severity: ERROR,
        field: 'description',
        params: { maxLength: 255 },
      },
    ]);
    expect(
      findTextIssues({
        description: 'Chi phí tư vấn',
        lines: [lineOf('Tiền điện'), lineOf('a'.repeat(256)), lineOf('b'.repeat(256), 2)],
      }),
    ).toEqual([
      {
        code: EJournalIssueCode.LineTextTooLong,
        severity: ERROR,
        field: 'description',
        lineNo: 2,
        params: { maxLength: 255 },
      },
      {
        code: EJournalIssueCode.LineTextTooLong,
        severity: ERROR,
        field: 'description',
        lineNo: 3,
        pairNo: 2,
        params: { maxLength: 255 },
      },
    ]);
  });

  it('counts characters: a letter outside the basic plane is one', () => {
    expect(findTextIssues({ description: '😀'.repeat(255), lines: [] })).toEqual([]);
  });
});
