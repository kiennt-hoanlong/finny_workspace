import {
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalIssue,
} from '@finny/shared';
import type { IPostedDraft } from './journal-batch-posting.service';
import { composePaidIssue } from './payroll-import-paid.rules';
import {
  composePayrollIssues,
  describePosting,
  maskDraftIssues,
  readLoggedPosting,
} from './payroll-import-posting.rules';

const postedOf = (seq: number, over: Partial<IPostedDraft> = {}): IPostedDraft => ({
  id: `bt-${seq}`,
  entryNumber: `BT-2025-0000${seq}`,
  documentNumber: `PKT-2025-0000${seq}`,
  isDocumentNumberGiven: true,
  ...over,
});

const typed = { documentNumber: 'PC-07', isDocumentNumberGiven: false };

describe('describePosting', () => {
  it('says how many were posted, from which number to which', () => {
    expect(describePosting([postedOf(1), postedOf(2), postedOf(3)])).toEqual({
      postedCount: 3,
      entryNumbers: { first: 'BT-2025-00001', last: 'BT-2025-00003' },
      documentNumbers: { first: 'PKT-2025-00001', last: 'PKT-2025-00003' },
    });
  });

  it('leaves out of the range a number typed on a draft', () => {
    expect(describePosting([postedOf(1, typed), postedOf(2), postedOf(3, typed)])).toMatchObject({
      entryNumbers: { first: 'BT-2025-00001', last: 'BT-2025-00003' },
      documentNumbers: { first: 'PKT-2025-00002', last: 'PKT-2025-00002' },
    });
    expect(describePosting([postedOf(1, typed)])).toMatchObject({
      postedCount: 1,
      documentNumbers: null,
    });
  });

  it('is nothing when nothing was posted', () => {
    expect(describePosting([])).toBeNull();
  });
});

describe('readLoggedPosting', () => {
  const entryNumbers = { first: 'BT-2025-00001', last: 'BT-2025-00003' };
  const documentNumbers = { first: 'PKT-2025-00001', last: 'PKT-2025-00003' };

  it('reads what the import logged when it was posted', () => {
    const after = { status: 'POSTED', entryCount: 3, entryNumbers, documentNumbers };
    expect(readLoggedPosting(after)).toEqual({ postedCount: 3, entryNumbers, documentNumbers });
  });

  it('reads a line of before v0.4.0, which has no document number', () => {
    expect(readLoggedPosting({ entryCount: 3, entryNumbers })).toEqual({
      postedCount: 3,
      entryNumbers,
      documentNumbers: null,
    });
  });

  it('leaves a draft posted on its own page to that page', () => {
    const after = { status: 'POSTED', entryCount: 1, entryNumbers, documentNumbers };
    expect(readLoggedPosting(after)).not.toBeNull();
    expect(readLoggedPosting({ ...after, entryId: 'bt-1' })).toBeNull();
  });

  it.each([[undefined], [null], [{}], [{ entryCount: 3 }]])('reads nothing in %p', (after) => {
    expect(readLoggedPosting(after)).toBeNull();
  });
});

describe('maskDraftIssues (QT-59 d)', () => {
  it('says that somebody is paid the month already, and who to those who see pay alone', () => {
    const holder = {
      holderId: 'bt-4',
      holderStatus: EJournalEntryStatus.Draft,
      holderNumber: null,
      holderDate: '2025-07-31',
    };
    const paid = composePaidIssue({ employeeCode: 'NV012', salaryMonth: '2025-07', holder });
    expect(maskDraftIssues([paid], { canSeePayroll: true })).toEqual([paid]);
    expect(maskDraftIssues([paid], { canSeePayroll: false })).toEqual([
      { ...paid, params: { employeeCode: null, salaryMonth: '2025-07', ...holder } },
    ]);
  });

  it.each([
    [EJournalIssueCode.LineReferenceInactive, 'departmentId', {}],
    [EJournalIssueCode.ProjectWithoutCustomer, 'projectId', {}],
    [EJournalIssueCode.LineFundSourceOtherAccount, 'fundSourceId', { accountCode: '1121' }],
  ])('names nothing a line of pay does, whatever is wrong with it: %s', (code, field, params) => {
    const issue: IJournalIssue = {
      code,
      severity: EJournalIssueSeverity.Error,
      lineNo: 1,
      field,
      params: { ...params, reference: 'KTX' },
    };
    const unnamed: IJournalIssue = { ...issue, params: { accountCode: '6421' } };
    expect(maskDraftIssues([issue, unnamed], { canSeePayroll: true })).toEqual([issue, unnamed]);
    expect(maskDraftIssues([issue, unnamed], { canSeePayroll: false })).toEqual([
      { ...issue, params: { ...params, reference: null } },
      unnamed,
    ]);
  });
});

describe('composePayrollIssues (5a)', () => {
  const lacking: IJournalIssue = {
    code: EJournalIssueCode.LineDimensionRequired,
    severity: EJournalIssueSeverity.Error,
    lineNo: 1,
    field: 'departmentId',
    params: { accountCode: '6421' },
  };
  const locked: IJournalIssue = {
    code: EJournalIssueCode.PeriodNotOpen,
    severity: EJournalIssueSeverity.Error,
  };

  const entries = [
    { id: 'bt-1', employeeCode: 'NV012', fileLineNo: 2 },
    { id: 'bt-2', employeeCode: 'NV015', fileLineNo: null },
  ];

  it('names the draft of each issue, its employee and their row of the file', () => {
    expect(
      composePayrollIssues(
        [
          { id: 'bt-1', issues: [lacking, locked] },
          { id: 'bt-2', issues: [locked] },
        ],
        entries,
        { canSeePayroll: true },
      ),
    ).toEqual([
      {
        ...lacking,
        entryId: 'bt-1',
        params: { accountCode: '6421', employeeCode: 'NV012', fileLineNo: 2 },
      },
      { ...locked, entryId: 'bt-1', params: { employeeCode: 'NV012', fileLineNo: 2 } },
      { ...locked, entryId: 'bt-2', params: { employeeCode: 'NV015', fileLineNo: null } },
    ]);
  });

  it('names neither the employee nor their department to who may not see pay (QT-59 d)', () => {
    const outOfUse: IJournalIssue = {
      code: EJournalIssueCode.LineReferenceInactive,
      severity: EJournalIssueSeverity.Error,
      lineNo: 1,
      field: 'departmentId',
      params: { reference: 'KTX' },
    };
    const refused = [{ id: 'bt-1', issues: [outOfUse, lacking] }];
    expect(composePayrollIssues(refused, entries, { canSeePayroll: false })).toEqual([
      {
        ...outOfUse,
        entryId: 'bt-1',
        params: { reference: null, employeeCode: null, fileLineNo: 2 },
      },
      {
        ...lacking,
        entryId: 'bt-1',
        params: { accountCode: '6421', employeeCode: null, fileLineNo: 2 },
      },
    ]);
  });
});
