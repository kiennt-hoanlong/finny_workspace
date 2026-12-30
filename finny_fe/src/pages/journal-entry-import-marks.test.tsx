import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { JOURNAL_ENTRY_ROUTE } from '@/features/journal';
import {
  importedDraftDetailFixture,
  journalEntryDetailFixture,
  mindraFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { JournalEntryPage } from './journal-entry-page';

import type { IJournalEntryDetail } from '@finny/shared';

const CURRENCY =
  'Dòng 3 của tệp: loại tiền XYZ không dùng được. Hãy điền mã loại tiền đang dùng ở FIN-02';
const DEPARTMENT =
  'Dòng 3 của tệp: phòng ban KTX không dùng được. Hãy điền mã phòng ban đang dùng ở FIN-01';
const FUND_SOURCE =
  'Dòng 9 của tệp so-nhat-ky-chung-08-2025.xlsx: nguồn tiền VCB99 không dùng được. Hãy điền mã nguồn tiền đang dùng ở FIN-02';
const NOTICE = /^Bút toán còn \d+ chỗ cần bổ sung theo tệp đã nhập$/;
const DISMISS_CURRENCY = `Đã kiểm, bỏ dấu: ${CURRENCY}`;

/** The entry without the mark on its currency, as the backend answers once it is dismissed. */
const withoutCurrencyMark = ({
  entryImport,
  ...entry
}: IJournalEntryDetail): IJournalEntryDetail => ({
  ...entry,
  entryImport: entryImport && {
    ...entryImport,
    marks: entryImport.marks.filter(({ lineId }) => lineId !== null),
  },
});

const withEveryMarkDismissible = ({
  entryImport,
  ...entry
}: IJournalEntryDetail): IJournalEntryDetail => ({
  ...entry,
  entryImport: entryImport && {
    ...entryImport,
    marks: entryImport.marks.map((mark) => ({ ...mark, canBeDismissed: true })),
  },
});

/** The page of `entry` to who may do `actions`; the answer to later reads can be changed. */
const renderEntry = async (
  entry: IJournalEntryDetail = importedDraftDetailFixture,
  actions: EPermissionAction[] = [EPermissionAction.View, EPermissionAction.Update],
) => {
  const read = { entry };
  server.use(http.get('*/journal-entries/:id', () => HttpResponse.json(read.entry)));
  signInWith(
    actions.map((action) => composePermissionCode(EAuditModule.Fin13, action)),
    mindraFixture,
  );
  renderWithProviders(
    <Routes>
      <Route element={<JournalEntryPage />} path={JOURNAL_ENTRY_ROUTE} />
    </Routes>,
    { locale: 'vi', route: `/ledger/entries/${entry.id}` },
  );
  await screen.findByRole('heading', { level: 1 });
  return read;
};

/** The table of the lines: the one with the accounts. */
const findLinesTable = async (): Promise<HTMLElement> => {
  const header = await screen.findByRole('columnheader', { name: 'Hạng mục chi phí' });
  const table = header.closest('table');
  if (!table) throw new Error('a column header is in a table');
  return table;
};

describe('the marks of a draft made of a catch-up file (UC 4.17, "Đánh dấu dòng thiếu")', () => {
  it('stand under the line they are about, and at the top when they are about the entry', async () => {
    await renderEntry();

    const notice = screen.getByText(NOTICE);
    expect(notice).toHaveTextContent('Bút toán còn 3 chỗ cần bổ sung theo tệp đã nhập');
    const rows = within(await findLinesTable())
      .getAllByRole('row')
      .map((row) => row.textContent ?? '');
    const rent = rows.findIndex((text) => text.startsWith('16427'));
    const bank = rows.findIndex((text) => text.startsWith('21121'));
    expect(rows[rent + 1]).toBe(DEPARTMENT);
    // Its rows are of a file merged into the draft: which one is said.
    expect(rows[bank + 1]).toBe(FUND_SOURCE);
    expect(rows).not.toContain(CURRENCY);
    expect(screen.getByText(CURRENCY)).toBeInTheDocument();
  });

  it('come with the old account of each line, in a column of their own', async () => {
    await renderEntry();

    const table = await findLinesTable();
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((header) => header.textContent);
    expect(headers.at(-1)).toBe('Tài khoản MISA cũ');
    const [, rent] = within(table).getAllByRole('row');
    expect(rent && within(rent).getAllByRole('cell').at(-1)).toHaveTextContent('6427');
  });

  it('are not on an entry typed by hand', async () => {
    await renderEntry(journalEntryDetailFixture);

    const table = await findLinesTable();
    expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
    expect(
      within(table).queryByRole('columnheader', { name: 'Tài khoản MISA cũ' }),
    ).not.toBeInTheDocument();
  });

  describe('"Đã kiểm, bỏ dấu"', () => {
    it('takes off a mark that may be right as it is (cu-40)', async () => {
      const dismissed: unknown[] = [];
      const read = await renderEntry();
      server.use(
        http.post('*/entry-imports/marks/:id/dismiss', ({ params }) => {
          dismissed.push(params.id);
          read.entry = withoutCurrencyMark(importedDraftDetailFixture);
          return new HttpResponse(null, { status: 204 });
        }),
      );
      // The other two are of a cell the account asks for: they go once it is filled in.
      expect(screen.getAllByRole('button', { name: /^Đã kiểm, bỏ dấu/ })).toHaveLength(1);

      await userEvent.click(screen.getByRole('button', { name: DISMISS_CURRENCY }));

      await waitFor(() => expect(screen.queryByText(CURRENCY)).not.toBeInTheDocument());
      expect(dismissed).toEqual(['eim-currency']);
      expect(screen.getByText(NOTICE)).toHaveTextContent('Bút toán còn 2 chỗ');
      expect(await screen.findByText('Đã bỏ dấu dòng 3 của tệp')).toBeInTheDocument();
      // No other mark can be taken off: the keyboard goes on from the title, not from the top.
      expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
    });

    it('goes on to the next mark that can be taken off', async () => {
      const entry = withEveryMarkDismissible(importedDraftDetailFixture);
      const read = await renderEntry(entry);
      server.use(
        http.post('*/entry-imports/marks/:id/dismiss', () => {
          read.entry = withoutCurrencyMark(entry);
          return new HttpResponse(null, { status: 204 });
        }),
      );

      await userEvent.click(screen.getByRole('button', { name: DISMISS_CURRENCY }));

      await waitFor(() => expect(screen.queryByText(CURRENCY)).not.toBeInTheDocument());
      const next = screen.getByRole('button', { name: `Đã kiểm, bỏ dấu: ${DEPARTMENT}` });
      await waitFor(() => expect(next).toHaveFocus());
    });

    it('is for who may edit entries', async () => {
      await renderEntry(importedDraftDetailFixture, [EPermissionAction.View]);

      expect(screen.getByText(CURRENCY)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Đã kiểm, bỏ dấu/ })).not.toBeInTheDocument();
    });

    it('says that someone else was first, and shows the entry as it now is', async () => {
      const read = await renderEntry();
      server.use(
        http.post('*/entry-imports/marks/:id/dismiss', () => {
          read.entry = withoutCurrencyMark(importedDraftDetailFixture);
          return HttpResponse.json({ code: EApiErrorCode.EntryImportStale }, { status: 409 });
        }),
      );

      await userEvent.click(screen.getByRole('button', { name: DISMISS_CURRENCY }));

      expect(
        await screen.findByText('Việc này vừa được người khác làm. Hãy tải lại trang'),
      ).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByText(CURRENCY)).not.toBeInTheDocument());
    });

    it('stays when nothing was saved, and says so', async () => {
      server.use(
        http.post('*/entry-imports/marks/:id/dismiss', () =>
          HttpResponse.json({ code: EApiErrorCode.LedgerBusy }, { status: 409 }),
        ),
      );
      await renderEntry();

      await userEvent.click(screen.getByRole('button', { name: DISMISS_CURRENCY }));

      expect(
        await screen.findByText('Sổ đang bận xử lý một thao tác khác. Hãy thử lại sau ít phút.'),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: DISMISS_CURRENCY })).toBeEnabled();
    });
  });
});
