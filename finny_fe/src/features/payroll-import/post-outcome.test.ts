import { EJournalIssueCode, EJournalIssueSeverity } from '@finny/shared';

import { partlyPostedPayrollImportFixture, payrollImportPostIssueFixtures } from '@/test-utils';

import { dropMarkIssues } from './post-outcome';

import type { IJournalIssue } from '@finny/shared';

/** The draft of 09/2026 whose file names a department that is not in use. */
const MARKED = 'je-pi-2026-09-07';
const ofMarked = payrollImportPostIssueFixtures.filter(({ entryId }) => entryId === MARKED);
const ofOthers = payrollImportPostIssueFixtures.filter(({ entryId }) => entryId !== MARKED);
const posted = partlyPostedPayrollImportFixture;

const issueOfMarked = (issue: Partial<IJournalIssue>): IJournalIssue => ({
  code: EJournalIssueCode.LineReferenceInactive,
  severity: EJournalIssueSeverity.Error,
  entryId: MARKED,
  lineNo: 2,
  ...issue,
});

describe('dropMarkIssues (UC 4.16, 2k after 5a)', () => {
  it('drops the department of that draft, on each of its lines, and keeps the other drafts', () => {
    const issues = [
      ...payrollImportPostIssueFixtures,
      issueOfMarked({ field: 'departmentId', params: { reference: 'KTX' } }),
    ];

    expect(ofOthers).not.toHaveLength(0);
    expect(dropMarkIssues({ posted, issues }, MARKED)).toEqual({ posted, issues: ofOthers });
  });

  it('keeps what else is wrong with that draft', () => {
    const others = [
      issueOfMarked({ field: 'expenseItemId', params: { reference: 'LUONG' } }),
      // A line added since, on an account that asks for a department.
      issueOfMarked({ code: EJournalIssueCode.LineDimensionRequired, field: 'departmentId' }),
    ];

    expect(dropMarkIssues({ posted: null, issues: [...ofMarked, ...others] }, MARKED)).toEqual({
      posted: null,
      issues: others,
    });
  });

  it('has nothing left to tell once nothing keeps a draft back', () => {
    expect(ofMarked).not.toHaveLength(0);
    expect(dropMarkIssues({ posted, issues: ofMarked }, MARKED)).toBeNull();
  });
});
