import {
  composePermissionCode,
  EAuditModule,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  importedDraftDetailFixture,
  journalEntryDetailFixture,
  journalEntryPreviewFixture,
  makeAccount,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { EditEntryForm } from './edit-entry-form';

import type { IJournalEntryDetail, IPreviewJournalEntryInput } from '@finny/shared';

const ACCOUNTS = [
  makeAccount({ id: 'acc-6427', code: '6427', name: 'Chi phí', requiresDepartment: false }),
  makeAccount({ id: 'acc-1121', code: '1121', name: 'Tiền gửi', requiresExpenseItem: false }),
];
const DEPARTMENT = /^Dòng 3 của tệp: phòng ban KTX không dùng được/;
const FUND_SOURCE =
  /^Dòng 9 của tệp so-nhat-ky-chung-08-2025.xlsx: nguồn tiền VCB99 không dùng được/;
const NOTICE = 'Bút toán còn 3 chỗ cần bổ sung trước khi ghi sổ';

/** The form of a saved draft, once its lines are on screen. */
const renderDraft = async (entry: IJournalEntryDetail): Promise<HTMLElement> => {
  signInWith(
    [EPermissionAction.View, EPermissionAction.Update].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
  );
  server.use(
    http.get('*/accounts', () => HttpResponse.json(ACCOUNTS)),
    http.get('*/journal-entries/:id', () => HttpResponse.json(entry)),
  );
  renderWithProviders(
    <EditEntryForm
      entryId={entry.id}
      loading={<p>loading form</p>}
      renderError={() => <p>failed</p>}
    />,
    { locale: 'vi', route: `/ledger/entries/${entry.id}/edit` },
  );
  return screen.findByRole('table', { name: 'Các dòng Nợ Có' });
};

/** Where in the table the row with `text` stands. */
const findRow = (table: HTMLElement, text: RegExp): number =>
  within(table)
    .getAllByRole('row')
    .findIndex((row) => text.test(row.textContent ?? ''));

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('the form of a draft made of a catch-up file (UC 4.17)', () => {
  it('says each mark under its line, and what is about the entry above the form', async () => {
    const table = await renderDraft(importedDraftDetailFixture);

    expect(screen.getByText(NOTICE)).toBeInTheDocument();
    expect(screen.getByText(/^Dòng 3 của tệp: loại tiền XYZ không dùng được/)).toBeInTheDocument();
    expect(findRow(table, DEPARTMENT)).toBe(findRow(table, /^16427/) + 1);
    expect(findRow(table, FUND_SOURCE)).toBe(findRow(table, /^21121/) + 1);
  });

  it('says under its line what the file left empty there too (2n)', async () => {
    const { entryImport } = importedDraftDetailFixture;
    const table = await renderDraft({
      ...importedDraftDetailFixture,
      entryImport: entryImport && {
        ...entryImport,
        issues: [
          {
            lineId: 'jl-2',
            rowNo: 9,
            fileName: 'so-nhat-ky-chung-08-2025.xlsx',
            issue: {
              code: EJournalIssueCode.LinePartyRequired,
              severity: EJournalIssueSeverity.Error,
              lineNo: 2,
              params: { accountCode: '1121' },
            },
          },
        ],
      },
    });

    const empty = /của tệp so-nhat-ky-chung-08-2025.xlsx: tài khoản 1121 bắt buộc có đối tượng/;
    expect(findRow(table, empty)).toBe(findRow(table, /^21121/) + 1);
  });

  it('says what a line typed since lacks without a row of the file, which has it', async () => {
    const { entryImport } = importedDraftDetailFixture;
    const table = await renderDraft({
      ...importedDraftDetailFixture,
      entryImport: entryImport && {
        ...entryImport,
        lines: entryImport.lines.filter(({ lineId }) => lineId !== 'jl-2'),
        marks: [],
        issues: [
          {
            lineId: 'jl-2',
            rowNo: 3,
            fileName: null,
            issue: {
              code: EJournalIssueCode.LineFundSourceRequired,
              severity: EJournalIssueSeverity.Error,
              lineNo: 2,
              params: { accountCode: '1121' },
            },
          },
        ],
      },
    });

    const empty = /^Tài khoản 1121 bắt buộc có nguồn tiền\. Hãy chọn nguồn tiền$/;
    expect(findRow(table, empty)).toBe(findRow(table, /^21121/) + 1);
  });

  it('keeps them with their lines: a copy of a line has none, and the next moves down', async () => {
    const table = await renderDraft(importedDraftDetailFixture);

    await userEvent.click(within(table).getByRole('button', { name: 'Sao chép dòng 1' }));

    expect(findRow(table, DEPARTMENT)).toBe(findRow(table, /^16427/) + 1);
    expect(findRow(table, /^26427/)).toBe(findRow(table, DEPARTMENT) + 1);
    expect(findRow(table, FUND_SOURCE)).toBe(findRow(table, /^31121/) + 1);
  });

  it('is worked out as the draft it is, not as an entry typed by hand (route 1.4)', async () => {
    const asked: IPreviewJournalEntryInput[] = [];
    server.use(
      http.post<never, IPreviewJournalEntryInput>(
        '*/journal-entries/validate',
        async ({ request }) => {
          asked.push(await request.json());
          return HttpResponse.json(journalEntryPreviewFixture);
        },
      ),
    );

    await renderDraft(importedDraftDetailFixture);

    await waitFor(() => expect(asked).toHaveLength(1), { timeout: 3000 });
    expect(asked[0]?.entryId).toBe(importedDraftDetailFixture.id);
  });

  it('has none for a draft typed by hand', async () => {
    await renderDraft(journalEntryDetailFixture);

    expect(screen.queryByText(/chỗ cần bổ sung trước khi ghi sổ$/)).not.toBeInTheDocument();
  });
});
