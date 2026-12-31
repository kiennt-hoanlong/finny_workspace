import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { SIDEBAR_MODULES } from '@/constants';
import { renderWithProviders } from '@/test-utils';

import { AppSidebar } from './app-sidebar';

/** Figma "Sidebar" → "Phân hệ", less "Đề nghị & duyệt": it had no page (TASK-1550). */
const MODULE_LABELS = [
  'Tổng quan',
  'Tiền mặt',
  'Tiền gửi',
  'Mua hàng',
  'Bán hàng',
  'Công cụ dụng cụ',
  'Tài sản cố định',
  'Tiền lương',
  'Thuế',
  'Kế toán',
  'Báo cáo',
  'Danh mục',
  'Hệ thống',
];

describe('AppSidebar', () => {
  it('lists the modules of the design in order, after the pinned hint', () => {
    renderWithProviders(<AppSidebar mode="expanded" modules={SIDEBAR_MODULES} />, { locale: 'vi' });

    const menu = screen.getByRole('navigation', { name: 'Menu chính' });
    expect(within(menu).getByText('Ghim các chức năng hay dùng tại đây')).toBeInTheDocument();
    expect(
      within(menu)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(MODULE_LABELS);
  });

  it('links each entry of SIDEBAR_MODULES to its path', () => {
    renderWithProviders(<AppSidebar mode="expanded" modules={SIDEBAR_MODULES} />, { locale: 'vi' });

    const links = within(screen.getByRole('navigation')).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(
      SIDEBAR_MODULES.map(({ path }) => path),
    );
    expect(screen.getByRole('link', { name: 'Danh mục' })).toHaveAttribute('href', '/catalogs');
  });

  it('opens the page of the module clicked, then marks that module', async () => {
    const { router } = renderWithProviders(
      <AppSidebar mode="expanded" modules={SIDEBAR_MODULES} />,
      { locale: 'vi' },
    );

    await userEvent.click(screen.getByRole('link', { name: 'Danh mục' }));

    expect(router.state.location.pathname).toBe('/catalogs');
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Danh mục');
  });

  it('marks the module of a page nested under it', () => {
    renderWithProviders(<AppSidebar mode="expanded" modules={SIDEBAR_MODULES} />, {
      locale: 'vi',
      route: '/catalogs/partners/p-1',
    });

    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Danh mục');
  });

  it('lists only the modules it is given, in their order', () => {
    const modules = SIDEBAR_MODULES.filter(({ id }) => id === 'overview' || id === 'system');
    renderWithProviders(<AppSidebar mode="expanded" modules={modules} />, { locale: 'vi' });

    const links = within(screen.getByRole('navigation')).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Tổng quan', 'Hệ thống']);
  });

  it('marks nothing on a page of a module left out', () => {
    const modules = SIDEBAR_MODULES.filter(({ id }) => id !== 'catalogs');
    renderWithProviders(<AppSidebar mode="expanded" modules={modules} />, {
      locale: 'vi',
      route: '/catalogs/partners',
    });

    expect(screen.queryByRole('link', { current: 'page' })).not.toBeInTheDocument();
  });

  it('marks the overview on the root path only', () => {
    renderWithProviders(<AppSidebar mode="expanded" modules={SIDEBAR_MODULES} />, {
      locale: 'vi',
      route: '/',
    });
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Tổng quan');
  });

  it('marks nothing on a page outside the modules', () => {
    renderWithProviders(<AppSidebar mode="expanded" modules={SIDEBAR_MODULES} />, {
      route: '/change-password',
    });
    expect(screen.queryByRole('link', { current: 'page' })).not.toBeInTheDocument();
  });

  it('names the panel button after the mode it switches to', async () => {
    const onToggleMode = vi.fn();
    renderWithProviders(
      <AppSidebar mode="collapsed" modules={SIDEBAR_MODULES} onToggleMode={onToggleMode} />,
      {
        locale: 'vi',
      },
    );

    await userEvent.click(screen.getByRole('button', { name: 'Mở rộng menu' }));

    expect(onToggleMode).toHaveBeenCalledOnce();
    expect(screen.getByRole('link', { name: 'Tiền mặt' })).toHaveAttribute('href', '/cash');
  });

  it('has no panel button without its action', () => {
    renderWithProviders(<AppSidebar mode="expanded" modules={SIDEBAR_MODULES} />, { locale: 'vi' });
    expect(screen.queryByRole('button', { name: 'Thu gọn menu' })).not.toBeInTheDocument();
  });
});
