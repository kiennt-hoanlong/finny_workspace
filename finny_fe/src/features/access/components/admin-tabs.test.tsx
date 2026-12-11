import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  mindraFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
  stubViewportWidth,
} from '@/test-utils';

import { AdminTabs } from './admin-tabs';

const view = (module: EAuditModule): string =>
  composePermissionCode(module, EPermissionAction.View);

const renderTabs = async (permissions: string[], route = '/system/companies') => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany: mindraFixture, permissions }),
    ),
  );
  const result = renderWithProviders(
    <>
      <AdminTabs />
      <p>loaded</p>
    </>,
    { locale: 'vi', route },
  );
  await screen.findByText('loaded');
  return result;
};

describe('AdminTabs', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('on a desktop', () => {
    beforeEach(() => {
      stubViewportWidth(1440);
    });

    it('shows the tabs of the built screens the user may view, the current one marked (H31)', async () => {
      await renderTabs([view(EAuditModule.Fin01), view(EAuditModule.Fin01Hr)]);

      const bar = await screen.findByRole('navigation', { name: 'Quản trị' });
      const links = within(bar).getAllByRole('link');
      expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
        ['Người dùng', '/system/users'],
        ['Pháp nhân', '/system/companies'],
        ['Phòng ban', '/system/departments'],
        ['Nhân viên', '/system/employees'],
        ['Vai trò và quyền', '/system/roles'],
        ['Rà soát quyền', '/system/access-review'],
        ['Phiên đăng nhập', '/system/sessions'],
      ]);
      expect(within(bar).getByRole('link', { current: 'page' })).toHaveTextContent('Pháp nhân');
    });

    it('shows only "Phòng ban" and "Nhân viên" to a user with View on FIN-01-HR alone (H31)', async () => {
      await renderTabs([view(EAuditModule.Fin01Hr)], '/system/departments');

      const bar = await screen.findByRole('navigation', { name: 'Quản trị' });
      expect(
        within(bar)
          .getAllByRole('link')
          .map((link) => link.textContent),
      ).toEqual(['Phòng ban', 'Nhân viên']);
    });

    it('shows nothing without a tab to show', async () => {
      await renderTabs([view(EAuditModule.Fin21)]);

      expect(screen.queryByRole('navigation', { name: 'Quản trị' })).not.toBeInTheDocument();
    });
  });

  it('is a select on a tablet, which opens the chosen screen (Figma 736:295490)', async () => {
    stubViewportWidth(768);
    const { router } = await renderTabs([view(EAuditModule.Fin01), view(EAuditModule.Fin01Hr)]);

    const select = await screen.findByRole('combobox', { name: 'Quản trị' });
    expect(select).toHaveTextContent('Quản trị › Pháp nhân');
    await userEvent.click(select);
    await userEvent.click(await screen.findByRole('option', { name: 'Quản trị › Phòng ban' }));

    expect(router.state.location.pathname).toBe('/system/departments');
  });
});
