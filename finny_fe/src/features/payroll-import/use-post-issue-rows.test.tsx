import { EJournalIssueCode, EJournalIssueSeverity } from '@finny/shared';
import { screen } from '@testing-library/react';

import { payrollImportPostIssueFixtures, renderWithProviders } from '@/test-utils';

import { usePostIssueRows } from './use-post-issue-rows';

import type { IJournalIssue } from '@finny/shared';

import type { IPostIssueRow } from './use-post-issue-rows';

const issue = (code: IJournalIssue['code'], rest: Partial<IJournalIssue>): IJournalIssue => ({
  code,
  severity: EJournalIssueSeverity.Error,
  entryId: 'je-1',
  ...rest,
});

const renderRows = async (issues: IJournalIssue[]): Promise<IPostIssueRow[]> => {
  const rows: { current: IPostIssueRow[] } = { current: [] };
  const Probe = () => {
    rows.current = usePostIssueRows(issues);
    return <p>shown</p>;
  };
  renderWithProviders(<Probe />, { locale: 'vi' });
  await screen.findByText('shown');
  return rows.current;
};

const readTexts = async (issues: IJournalIssue[]): Promise<string[]> =>
  (await renderRows(issues)).map(({ text }) => text);

describe('usePostIssueRows (UC 4.16, 5a)', () => {
  it('says each thing once for a draft, after its employee and the row of the file', async () => {
    // Two lines of the first draft lack the same department.
    expect(await renderRows(payrollImportPostIssueFixtures)).toMatchObject([
      {
        entryId: 'je-pi-2026-09-03',
        employeeCode: 'NV-0003',
        lineNo: 4,
        text: 'NV-0003 (dòng 4 của tệp): tài khoản 6421 bắt buộc có phòng ban. Hãy chọn phòng ban',
      },
      {
        entryId: 'je-pi-2026-09-07',
        employeeCode: 'NV-0007',
        lineNo: 8,
        text: 'NV-0007 (dòng 8 của tệp): phòng ban KTX không dùng được. Hãy chọn phòng ban đang dùng',
      },
    ]);
  });

  it('keeps apart what two accounts of a draft lack, and what two drafts lack', async () => {
    const lacks = (entryId: string, employeeCode: string, accountCode: string) =>
      issue(EJournalIssueCode.LineDimensionRequired, {
        entryId,
        lineNo: 1,
        field: 'departmentId',
        params: { dimension: 'DEPARTMENT', accountCode, employeeCode, fileLineNo: 2 },
      });

    const rows = await renderRows([
      lacks('je-1', 'NV012', '6421'),
      lacks('je-1', 'NV012', '6427'),
      lacks('je-2', 'NV004', '6421'),
    ]);

    expect(new Set(rows.map(({ key }) => key)).size).toBe(3);
  });

  it('asks for a locked period to be reopened: the posting date cannot be changed', async () => {
    const params = { period: '2025-07', employeeCode: 'NV012', fileLineNo: 2 };

    expect(await readTexts([issue(EJournalIssueCode.PeriodNotOpen, { params })])).toEqual([
      'NV012 (dòng 2 của tệp): kỳ 07/2025 đã khóa. Hãy nhờ Kế toán trưởng mở lại kỳ rồi ghi sổ',
    ]);
  });

  it('names what it has of an import made before v0.4.0, which kept no row', async () => {
    const lacks = (params: Record<string, string | number | null>) =>
      issue(EJournalIssueCode.LineDimensionRequired, {
        lineNo: 1,
        params: { dimension: 'DEPARTMENT', accountCode: '6421', ...params },
      });

    expect(
      await readTexts([
        lacks({ employeeCode: 'NV012', fileLineNo: null }),
        lacks({ fileLineNo: 3 }),
        lacks({}),
      ]),
    ).toEqual([
      'NV012: tài khoản 6421 bắt buộc có phòng ban. Hãy chọn phòng ban',
      'Dòng 3 của tệp: tài khoản 6421 bắt buộc có phòng ban. Hãy chọn phòng ban',
      'Tài khoản 6421 bắt buộc có phòng ban. Hãy chọn phòng ban',
    ]);
  });

  it('gives the row of the file alone for a line with no amount, or with two', async () => {
    const params = { employeeCode: 'NV012', fileLineNo: 2 };
    const wrong = [3, 5].map((lineNo) =>
      issue(EJournalIssueCode.LineAmountInvalid, { lineNo, params }),
    );

    expect(await readTexts(wrong)).toEqual([
      'NV012 (dòng 2 của tệp): bút toán có dòng chưa đúng. Hãy nhập một bên Nợ hoặc Có, số tiền lớn hơn 0',
    ]);
  });

  it('tells the row of the file alone to who may not see pay (QT-59 d)', async () => {
    const params = { reference: null, employeeCode: null, fileLineNo: 2 };
    const masked = issue(EJournalIssueCode.LineReferenceInactive, {
      lineNo: 1,
      field: 'departmentId',
      params,
    });

    expect(await renderRows([masked])).toMatchObject([
      {
        employeeCode: '',
        lineNo: 2,
        text: 'Dòng 2 của tệp: phòng ban không dùng được. Hãy chọn phòng ban đang dùng',
      },
    ]);
  });

  it('sends to the entry for what it has no sentence for', async () => {
    const params = { reference: 'X', employeeCode: 'NV012', fileLineNo: 2 };
    const unknown = issue(EJournalIssueCode.LineReferenceInactive, { field: 'taxCodeId', params });

    expect(await readTexts([unknown])).toEqual([
      'NV012 (dòng 2 của tệp): bút toán chưa đủ điều kiện ghi sổ. Hãy mở bút toán để xem',
    ]);
  });
});
