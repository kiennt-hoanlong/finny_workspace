import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import {
  expectRefusedPage,
  mindraFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { routes } from '../router';
import { JournalEntryPage } from './journal-entry-page';

const VIEW = [composePermissionCode(EAuditModule.Fin13, EPermissionAction.View)];

const renderPage = (id = 'je-1') =>
  renderWithProviders(
    <Routes>
      <Route element={<JournalEntryPage />} path="ledger/entries/:entryId" />
    </Routes>,
    { locale: 'vi', route: `/ledger/entries/${id}` },
  );

describe('JournalEntryPage', () => {
  it('reads the entry the address names, and titles the tab after it', async () => {
    const asked: string[] = [];
    server.events.on('request:start', ({ request }) => {
      asked.push(new URL(request.url).pathname);
    });
    signInWith(VIEW, mindraFixture);
    renderPage();

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Chi tiết bút toán · Thuê văn phòng tháng 1',
      }),
    ).toBeInTheDocument();
    expect(asked.some((path) => path.endsWith('/journal-entries/je-1'))).toBe(true);
    await waitFor(() => expect(document.title).toContain('Bút toán'));
    server.events.removeAllListeners();
  });

  it('shows the page for a missing entry when the backend knows none by that id', async () => {
    server.use(
      http.get('*/journal-entries/:id', () =>
        HttpResponse.json({ code: EApiErrorCode.JournalEntryNotFound }, { status: 404 }),
      ),
    );
    signInWith(VIEW, mindraFixture);
    renderPage('je-404');

    expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });

  it('refuses someone without View of FIN-13, and asks for nothing of the entry', async () => {
    const asked = vi.fn();
    server.use(
      http.get('*/journal-entries/:id', () => {
        asked();
        return HttpResponse.json({}, { status: 403 });
      }),
    );
    signInWith([], mindraFixture);
    await expectRefusedPage({
      routes,
      route: '/ledger/entries/je-1',
      sentence: 'Bạn không có quyền xem sổ kế toán tại Mindra. Hãy liên hệ quản trị viên',
    });
    expect(asked).not.toHaveBeenCalled();
  });
});
