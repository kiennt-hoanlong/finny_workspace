import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import {
  expectRefusedPage,
  mindraFixture,
  renderWithProviders,
  server,
  signInWith,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from '../router';
import { JournalDraftsPage } from './journal-drafts-page';

const VIEW = [composePermissionCode(EAuditModule.Fin13, EPermissionAction.View)];

const renderPage = () =>
  renderWithProviders(<JournalDraftsPage />, { locale: 'vi', route: '/ledger/journal/drafts' });

describe('JournalDraftsPage', () => {
  // The tabs are links from a tablet up, and the design is drawn for a desktop.
  beforeEach(() => {
    stubViewportWidth(1440);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps the head of the general journal, with its own tab and list (Figma 1475:254875)', async () => {
    signInWith(VIEW, mindraFixture);
    renderPage();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sổ Nhật ký chung' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Mẫu S03a-DN')).toBeInTheDocument();
    const tabs = within(screen.getByRole('navigation', { name: 'Sổ sách' }));
    expect(tabs.getByRole('link', { name: 'Bút toán nháp và đã hủy' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(tabs.getByRole('link', { name: 'Nhật ký chung' })).not.toHaveAttribute('aria-current');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Bút toán nháp và đã hủy · Mindra' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'In' })).toBeEnabled();
    await waitFor(() => expect(document.title).toContain('Bút toán nháp và đã hủy'));
  });

  it('refuses someone without View of FIN-13, and asks for nothing of the list', async () => {
    const asked = vi.fn();
    server.use(
      http.get('*/journal-entries', () => {
        asked();
        return HttpResponse.json({}, { status: 403 });
      }),
    );
    signInWith([], mindraFixture);
    await expectRefusedPage({
      routes,
      route: '/ledger/journal/drafts',
      sentence: 'Bạn không có quyền xem sổ kế toán tại Mindra. Hãy liên hệ quản trị viên',
    });
    expect(asked).not.toHaveBeenCalled();
  });
});
