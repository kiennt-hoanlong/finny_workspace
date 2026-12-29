import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  generalJournalPageFixture,
  mindraFixture,
  misaExportFixture,
  misaExportPageFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { MisaExportButton } from './misa-export-button';
import { MisaExportHistory } from './misa-export-history';

import type { IMisaExport } from '@finny/shared';

const TITLE = 'Các lần đã xuất sang MISA';
const VIEW = [composePermissionCode(EAuditModule.Fin02, EPermissionAction.View)];

const renderHistory = (permissions = VIEW) => {
  signInWith(permissions, mindraFixture);
  return renderWithProviders(
    <>
      <MisaExportButton />
      <MisaExportHistory />
    </>,
    { locale: 'vi', route: '/ledger/journal' },
  );
};

/** Answers the list with `items`, as page `page` of `totalPages`, and keeps the pages asked for. */
const answerExports = (items: IMisaExport[], total = items.length) => {
  const asked: (string | null)[] = [];
  server.use(
    http.get('*/misa-exports', ({ request }) => {
      const page = new URL(request.url).searchParams.get('page');
      asked.push(page);
      const { limit } = misaExportPageFixture.meta;
      const meta = { page: Number(page), limit, total, totalPages: Math.ceil(total / limit) };
      return HttpResponse.json({ items, meta });
    }),
  );
  return asked;
};

const forbidExport = (): void =>
  server.use(
    http.get('*/general-journal', () => {
      const meta = { ...generalJournalPageFixture.meta, canExportMisa: false };
      return HttpResponse.json({ ...generalJournalPageFixture, meta });
    }),
  );

/** The names of the files saved to the downloads of the browser. */
const recordSavedFiles = () => {
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:file-1' }));
  const saved: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function recordClick(
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download);
  });
  return saved;
};

const cellsOf = (row: HTMLElement): (string | null)[] =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

const FILE = `Tải tệp ${misaExportFixture.fileName}`;

describe('MisaExportHistory (FIN-02 QT-89)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('lists each export: its number, period, who, when, entries, lines and file (Figma 1665:224098)', async () => {
    const second = {
      ...misaExportFixture,
      id: 'mx-2',
      exportNo: 2,
      periodId: 'ap-2026-12',
      entryCount: 1_204,
      lineCount: 3_000,
      exportedAt: '2027-02-25T03:30:00.000Z',
      fileName: 'so-nhat-ky-chung-12-2026.xlsx',
    };
    answerExports([second, misaExportFixture]);
    renderHistory();

    expect(await screen.findByRole('heading', { level: 2, name: TITLE })).toBeInTheDocument();
    expect(screen.getByText('2 lượt')).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Lượt', 'Kỳ', 'Người xuất', 'Thời điểm', 'Số bút toán', 'Số dòng', 'Tệp']);
    expect(within(table).getAllByRole('row').slice(1).map(cellsOf)).toEqual([
      ['2', '12/2026', 'Trần Thị Bình', '25/02/2027 10:30', '1.204', '3.000', second.fileName],
      ['1', '01/2027', 'Trần Thị Bình', '28/01/2027 15:30', '5', '12', misaExportFixture.fileName],
    ]);
    expect(screen.queryByRole('button', { name: 'Trang sau' })).not.toBeInTheDocument();
  });

  it('gives the file again to whoever may export', async () => {
    const saved = recordSavedFiles();
    renderHistory();

    await userEvent.click(await screen.findByRole('button', { name: FILE }));

    await waitFor(() => expect(saved).toEqual([misaExportFixture.fileName]));
  });

  it('only names the file to someone who may not export', async () => {
    forbidExport();
    renderHistory();

    expect(await screen.findByText(misaExportFixture.fileName)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: FILE })).not.toBeInTheDocument();
  });

  it('says why a file did not arrive', async () => {
    server.use(http.get('*/misa-exports/:id/file', () => HttpResponse.error()));
    renderHistory();

    await userEvent.click(await screen.findByRole('button', { name: FILE }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.',
    );
  });

  it('is not there without "Xem" of FIN-02, and asks for nothing', async () => {
    const asked = answerExports([misaExportFixture]);
    renderHistory([]);

    await screen.findByRole('button', { name: 'Xuất sang MISA' });
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
    expect(asked).toEqual([]);
  });

  it('is not there before the first export', async () => {
    const asked = answerExports([]);
    const { queryClient } = renderHistory();

    await waitFor(() => expect(asked).toEqual(['1']));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
  });

  it('turns the pages of a long list', async () => {
    const asked = answerExports([misaExportFixture], 51);
    renderHistory();

    expect(await screen.findByText('51 lượt')).toBeInTheDocument();
    expect(screen.getByText('Tổng số: 51 lượt')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }));

    await waitFor(() => expect(asked).toEqual(['1', '2']));
  });

  it('says that the list could not be read, and reads it on "Tải lại"', async () => {
    server.use(http.get('*/misa-exports', () => HttpResponse.error(), { once: true }));
    renderHistory();

    expect(
      await screen.findByText('Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

    expect(await screen.findByText('1 lượt')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tải lại' })).not.toBeInTheDocument();
  });

  it('has the export just made, without a reload of the page', async () => {
    recordSavedFiles();
    const asked = answerExports([misaExportFixture]);
    renderHistory();

    await screen.findByText('1 lượt');
    answerExports([{ ...misaExportFixture, id: 'mx-2', exportNo: 2 }, misaExportFixture]);
    await userEvent.click(screen.getByRole('button', { name: 'Xuất sang MISA' }));
    await userEvent.click(screen.getByRole('button', { name: 'Xuất' }));

    expect(await screen.findByText('2 lượt')).toBeInTheDocument();
    expect(asked).toEqual(['1']);
  });
});
