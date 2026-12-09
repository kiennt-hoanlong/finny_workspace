import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { getCssDeclarations, readCss } from '../../testing';
import { AppHeaderNotifications } from './app-header-notifications';

import type { IAppHeaderNotification } from './app-header-notifications';

const css = readCss('blocks/app-header/app-header-notifications.module.css');

const NOTIFICATIONS: IAppHeaderNotification[] = [
  {
    id: 'n1',
    title: 'Phiếu chi PC00125 chờ duyệt',
    description: 'Nguyễn Văn Bình gửi đề nghị duyệt 1.850.000 đ',
    time: '5 phút trước',
    isUnread: true,
  },
  { id: 'n2', title: 'Đã khoá sổ tháng 11/2026', time: '2 giờ trước' },
];

const renderNotifications = (notifications = NOTIFICATIONS) => {
  const handlers = { onMarkAllRead: vi.fn(), onViewAll: vi.fn(), onNotificationClick: vi.fn() };
  render(
    <AppHeaderNotifications
      emptyText="Không có thông báo mới"
      label="Thông báo"
      markAllReadLabel="Đánh dấu đã đọc"
      notifications={notifications}
      title="Thông báo"
      unreadLabel="Chưa đọc"
      viewAllLabel="Xem tất cả thông báo"
      {...handlers}
    />,
  );
  return { ...handlers, trigger: screen.getByRole('button', { name: 'Thông báo' }) };
};

describe('AppHeaderNotifications', () => {
  it('marks the bell while a notification is unread', () => {
    const { trigger } = renderNotifications();
    expect(trigger).toHaveAttribute('data-unread');
  });

  it('shows no mark when everything is read', () => {
    const { trigger } = renderNotifications([NOTIFICATIONS[1] as IAppHeaderNotification]);
    expect(trigger).not.toHaveAttribute('data-unread');
  });

  it('opens the notifications, the unread ones announced', async () => {
    const { trigger } = renderNotifications();
    await userEvent.click(trigger);
    const items = within(screen.getByRole('dialog', { name: 'Thông báo' })).getAllByRole(
      'listitem',
    );
    expect(
      items.map((item) => [
        item.textContent,
        within(item).queryByRole('img', { name: 'Chưa đọc' }),
      ]),
    ).toEqual([
      [
        'Phiếu chi PC00125 chờ duyệtNguyễn Văn Bình gửi đề nghị duyệt 1.850.000 đ5 phút trước',
        expect.anything(),
      ],
      ['Đã khoá sổ tháng 11/20262 giờ trước', null],
    ]);
  });

  it('runs its actions: mark as read, open a notification, view all', async () => {
    const { trigger, onMarkAllRead, onNotificationClick, onViewAll } = renderNotifications();
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã đọc' }));
    await userEvent.click(screen.getByRole('button', { name: /Đã khoá sổ tháng 11\/2026/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Xem tất cả thông báo' }));
    expect([
      onMarkAllRead.mock.calls.length,
      onNotificationClick.mock.calls,
      onViewAll.mock.calls.length,
    ]).toEqual([1, [['n2']], 1]);
  });

  it('says so when there is no notification', async () => {
    const { trigger } = renderNotifications([]);
    await userEvent.click(trigger);
    expect(screen.getByRole('dialog')).toHaveTextContent('Không có thông báo mới');
  });

  it('closes on Escape with the focus back on the bell', async () => {
    const { trigger } = renderNotifications();
    await userEvent.click(trigger);
    await userEvent.keyboard('{Escape}');
    expect([screen.queryByRole('dialog'), document.activeElement]).toEqual([null, trigger]);
  });

  it('scrolls a long list inside the popover instead of growing past the screen', () => {
    expect(getCssDeclarations(css, '.list')['overflow-y']).toBe('auto');
  });

  it('fills the bell with accent while open (Figma State=Open)', () => {
    expect(getCssDeclarations(css, ".bell[aria-expanded='true']").background).toBe(
      'var(--mindra-accent)',
    );
  });
});
