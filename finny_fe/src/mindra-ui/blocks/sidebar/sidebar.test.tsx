import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { BanknoteIcon, HomeIcon, LandmarkIcon } from '../../icons';
import { Sidebar } from './sidebar';

import type { ISidebarLinkProps, ISidebarSection, TSidebarMode } from './sidebar';

const SECTIONS: ISidebarSection[] = [
  { id: 'pinned', title: 'Hay dùng', items: [], emptyText: 'Ghim các chức năng hay dùng tại đây' },
  {
    id: 'modules',
    title: 'Phân hệ',
    items: [
      { id: 'home', label: 'Tổng quan', href: '/', icon: HomeIcon },
      { id: 'cash', label: 'Tiền mặt', href: '/cash', icon: BanknoteIcon },
      { id: 'bank', label: 'Tiền gửi', href: '/bank', icon: LandmarkIcon },
    ],
  },
];

const renderSidebar = (mode: TSidebarMode = 'expanded', extra = {}) =>
  render(
    <Sidebar
      activeItemId="cash"
      aria-label="Phân hệ kế toán"
      mode={mode}
      quickAddLabel="Thêm nhanh"
      sections={SECTIONS}
      {...extra}
    />,
  );

describe('Sidebar', () => {
  it('lists the modules as links and marks the open one as the current page', () => {
    renderSidebar();
    const nav = screen.getByRole('navigation', { name: 'Phân hệ kế toán' });
    expect([
      within(nav)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
      within(nav).getByRole('link', { name: 'Tiền mặt' }).getAttribute('aria-current'),
      within(nav).getByRole('link', { name: 'Tổng quan' }).getAttribute('aria-current'),
    ]).toEqual([['/', '/cash', '/bank'], 'page', null]);
  });

  it('shows the hint of an empty section', () => {
    renderSidebar();
    expect(screen.getByText('Ghim các chức năng hay dùng tại đây')).toBeInTheDocument();
  });

  it('folds and unfolds a section', async () => {
    renderSidebar();
    const toggle = screen.getByRole('button', { name: 'Phân hệ' });
    await userEvent.click(toggle);
    const folded = [
      toggle.getAttribute('aria-expanded'),
      screen.queryByRole('link', { name: 'Tiền gửi' }),
    ];
    await userEvent.click(toggle);
    expect([folded, screen.getByRole('link', { name: 'Tiền gửi' }).isConnected]).toEqual([
      ['false', null],
      true,
    ]);
  });

  it('keeps names for icon-only items when collapsed, with a tooltip on hover', async () => {
    renderSidebar('collapsed');
    const cash = screen.getByRole('link', { name: 'Tiền mặt' });
    await userEvent.hover(cash);
    expect([cash.textContent, screen.getByRole('tooltip').textContent]).toEqual(['', 'Tiền mặt']);
  });

  it('runs the quick add action', async () => {
    const onQuickAdd = vi.fn();
    renderSidebar('expanded', { onQuickAdd });
    await userEvent.click(screen.getByRole('button', { name: 'Thêm nhanh' }));
    expect(onQuickAdd).toHaveBeenCalledTimes(1);
  });

  it('renders links with the router link component it is given', () => {
    const RouterLink = ({ href, children, ...props }: ISidebarLinkProps) => (
      <a data-router="yes" href={`#${href}`} {...props}>
        {children}
      </a>
    );
    renderSidebar('expanded', { linkComponent: RouterLink });
    expect(screen.getByRole('link', { name: 'Tiền gửi' }).getAttribute('href')).toBe('#/bank');
  });
});
