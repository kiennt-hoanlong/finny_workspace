import {
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalEntryInput,
  IJournalEntryLineInput,
  IJournalIssue,
  JOURNAL_DESCRIPTION_MAX_LENGTH,
  JOURNAL_LINE_DESCRIPTION_MAX_LENGTH,
} from '@finny/shared';

const PLACE = { severity: EJournalIssueSeverity.Error, field: 'description' };

/** By character: a letter outside the basic plane is one, not two. */
const isLongerThan = (text: string | null, maxLength: number): boolean =>
  [...(text ?? '')].length > maxLength;

const findLineTextIssues = (line: IJournalEntryLineInput, lineNo: number): IJournalIssue[] =>
  isLongerThan(line.description, JOURNAL_LINE_DESCRIPTION_MAX_LENGTH)
    ? [
        {
          ...PLACE,
          code: EJournalIssueCode.LineTextTooLong,
          lineNo,
          ...(line.pairNo === null ? {} : { pairNo: line.pairNo }),
          params: { maxLength: JOURNAL_LINE_DESCRIPTION_MAX_LENGTH },
        },
      ]
    : [];

/**
 * MSG-CHUNG-21 (BA-Q-089): "Diễn giải" and "Diễn giải dòng" fit their boxes. Asked of what a form
 * sends, not when a draft is posted: one saved while the boxes took 500 characters is still posted,
 * cancelled and reversed as it is.
 */
export const findTextIssues = ({
  description,
  lines,
}: Pick<IJournalEntryInput, 'description' | 'lines'>): IJournalIssue[] => [
  ...(isLongerThan(description, JOURNAL_DESCRIPTION_MAX_LENGTH)
    ? [
        {
          ...PLACE,
          code: EJournalIssueCode.EntryTextTooLong,
          params: { maxLength: JOURNAL_DESCRIPTION_MAX_LENGTH },
        },
      ]
    : []),
  ...lines.flatMap((line, index) => findLineTextIssues(line, index + 1)),
];
