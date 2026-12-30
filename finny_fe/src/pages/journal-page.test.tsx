import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  expectRefusedPage,
  ledgerIntegrityIncidentFixture,
  mindraFixture,
  renderWithProviders,
  server,
  signInWith,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from '../router';
import { JournalPage } from './journal-page';

const VIEW = [composePermissionCode(EAuditModule.Fin13, EPermissionAction.View)];

/** Whoever may export to MISA as well. */
const VIEW_AND_EXPORT = [
  ...VIEW,
  ...[EPermissionAction.View, EPermissionAction.Export].map((action) =>
    composePermissionCode(EAuditModule.Fin02, action),
  ),
];

const renderPage = () =>
  renderWithProviders(<JournalPage />, { locale: 'vi', route: '/ledger/journal' });

describe('JournalPage', () => {
  // The tabs are links from a tablet up, and the design is drawn for a desktop.
  beforeEach(() => {
    stubViewportWidth(1440);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the header, the tabs, the filters and the journal of the working company (Figma 738:45410)', async () => {
    signInWith(VIEW, mindraFixture);
    renderPage();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sổ Nhật ký chung' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Mẫu S03a-DN')).toBeInTheDocument();
    expect(screen.getByText('Pháp nhân: Mindra')).toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: 'Sổ sách' })).getByRole('link', {
        name: 'Nhật ký chung',
      }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      screen.getByRole('searchbox', { name: 'Tìm theo số chứng từ, diễn giải' }),
    ).toBeVisible();
    expect(await screen.findByRole('table')).toBeInTheDocument();
    await waitFor(() => expect(document.title).toContain('Sổ Nhật ký chung'));
  });

  it('US-01 R36 (FIN-02): says the connection was lost, and "Tải lại" reads the journal again', async () => {
    signInWith(VIEW, mindraFixture);
    server.use(http.get('*/general-journal', () => HttpResponse.error(), { once: true }));
    renderPage();

    expect(
      await screen.findByText('Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('offers "In" to everybody who may read the journal, before "Xuất sang MISA" (Figma 1827:348282)', async () => {
    signInWith(VIEW_AND_EXPORT, mindraFixture);
    const { unmount } = renderPage();
    const print = await screen.findByRole('button', { name: 'In' });
    expect(
      print.compareDocumentPosition(await screen.findByRole('button', { name: 'Xuất sang MISA' })),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    unmount();

    signInWith(VIEW, mindraFixture);
    renderPage();
    expect(await screen.findByRole('button', { name: 'In' })).toBeEnabled();
  });

  it('closes and exports the MISA version from its head, and lists the exports under the journal (Figma 1680:304637, 1665:224098)', async () => {
    signInWith(VIEW_AND_EXPORT, mindraFixture);
    renderWithProviders(<JournalPage />, {
      locale: 'vi',
      route: '/ledger/journal',
      searchParams: '?version=MISA',
    });

    const close = await screen.findByRole('button', { name: 'Chốt version MISA' });
    const exportButton = screen.getByRole('button', { name: 'Xuất sang MISA' });
    expect(exportButton.compareDocumentPosition(close)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const exports = await screen.findByRole('heading', { name: 'Các lần đã xuất sang MISA' });
    const journal = screen.getByRole('heading', { name: 'Nhật ký chung · Mindra' });
    expect(journal.compareDocumentPosition(exports)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('warns above the tabs while an incident is open on the books (UC 4.7, 2b)', async () => {
    signInWith(VIEW, mindraFixture);
    server.use(
      http.get('*/ledger/integrity', () => HttpResponse.json(ledgerIntegrityIncidentFixture)),
    );
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sổ của Mindra đang có sự cố sửa dữ liệu ở kỳ 10/2027',
    );
  });

  it('refuses someone without View of FIN-13, and asks for nothing of the journal', async () => {
    const asked = vi.fn();
    server.use(
      http.get('*/general-journal', () => {
        asked();
        return HttpResponse.json({}, { status: 403 });
      }),
    );
    signInWith([], mindraFixture);
    await expectRefusedPage({
      routes,
      route: '/ledger/journal',
      sentence: 'Bạn không có quyền xem sổ kế toán tại Mindra. Hãy liên hệ quản trị viên',
    });
    expect(asked).not.toHaveBeenCalled();
  });
});
