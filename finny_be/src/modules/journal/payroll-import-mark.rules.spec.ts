import { EJournalIssueCode, EJournalIssueSeverity, EPayrollImportMarkCode } from '@finny/shared';
import { findEntryMarks, findMarkIssues, IPayrollLineMark } from './payroll-import-mark.rules';

const { DepartmentRequired, DepartmentInvalid } = EPayrollImportMarkCode;

type TLine = IPayrollLineMark['line'];

const markOf = ({
  line,
  ...over
}: Partial<Omit<IPayrollLineMark, 'line'>> & { line?: Partial<TLine> } = {}): IPayrollLineMark => ({
  entryId: 'bt-012',
  row: { lineNo: 2, employeeCode: 'NV012' },
  code: DepartmentInvalid,
  params: { departmentCode: 'KTX' },
  isDismissed: false,
  ...over,
  line: { lineNo: 1, departmentId: null, requiresDepartment: false, ...line },
});

const required = { code: DepartmentRequired, params: { accountCode: '6421' } };

/** 2j: the account asks for a department, and the books say so themselves. */
const LACKING = markOf({ ...required, line: { requiresDepartment: true } });
/** 2k: the file names a department that is not in use, on an account that asks for none. */
const UNKNOWN = markOf();

const issueOf = (lineNo: number, reference: string) => ({
  code: EJournalIssueCode.LineReferenceInactive,
  severity: EJournalIssueSeverity.Error,
  lineNo,
  field: 'departmentId',
  params: { reference },
});

describe('what the file left undone on a draft (UC 4.16, 2j and 2k)', () => {
  it('waits for a department the account asks for, whatever anyone says', () => {
    const { row, code, params, entryId } = LACKING;
    const mark = { entryId, ...row, code, params, canDismiss: false };
    expect(findEntryMarks([LACKING])).toEqual([mark]);
    expect(findEntryMarks([{ ...LACKING, isDismissed: true }])).toEqual([mark]);
    // The posting of the draft asks for it already.
    expect(findMarkIssues([LACKING])).toEqual(new Map());
  });

  it('waits for somebody to complete a department not in use, or to say that it needs none', () => {
    const { row, code, params, entryId } = UNKNOWN;
    expect(findEntryMarks([UNKNOWN])).toEqual([
      { entryId, ...row, code, params, canDismiss: true },
    ]);
    expect(findMarkIssues([UNKNOWN])).toEqual(new Map([['bt-012', [issueOf(1, 'KTX')]]]));
  });

  it.each([
    ['its line has a department now', markOf({ line: { departmentId: 'kt' } })],
    ['somebody said that it needs none', markOf({ isDismissed: true })],
    ['the account asks for none any more', markOf(required)],
  ])('is done once %s', (_case, mark) => {
    expect(findEntryMarks([mark])).toEqual([]);
    expect(findMarkIssues([mark])).toEqual(new Map());
  });

  it('waits again when the line goes to an account that asks for a department', () => {
    const moved = markOf({ isDismissed: true, line: { requiresDepartment: true } });
    expect(findEntryMarks([moved])).toEqual([
      expect.objectContaining({ code: DepartmentInvalid, canDismiss: false }),
    ]);
    expect(findMarkIssues([moved])).toEqual(new Map());
  });

  it('is said once a draft, and line by line when it is posted', () => {
    const second = markOf({ line: { lineNo: 9 } });
    const other = markOf({ entryId: 'bt-015', row: { lineNo: 3, employeeCode: 'NV015' } });
    expect(findEntryMarks([UNKNOWN, second, other]).map(({ entryId }) => entryId)).toEqual([
      'bt-012',
      'bt-015',
    ]);
    expect(findMarkIssues([UNKNOWN, second, other])).toEqual(
      new Map([
        ['bt-012', [issueOf(1, 'KTX'), issueOf(9, 'KTX')]],
        ['bt-015', [issueOf(1, 'KTX')]],
      ]),
    );
  });

  it('cannot be dismissed while one line of the draft goes to an account that asks', () => {
    const asking = markOf({ line: { lineNo: 9, requiresDepartment: true } });
    expect(findEntryMarks([UNKNOWN, asking])).toEqual([
      expect.objectContaining({ entryId: 'bt-012', canDismiss: false }),
    ]);
    expect(findEntryMarks([asking, UNKNOWN])).toEqual([
      expect.objectContaining({ entryId: 'bt-012', canDismiss: false }),
    ]);
  });
});
