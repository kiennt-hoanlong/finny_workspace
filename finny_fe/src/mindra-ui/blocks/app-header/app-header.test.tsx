import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  AppHeader,
  AppHeaderAvatar,
  AppHeaderDataYear,
  AppHeaderEntity,
  AppHeaderSearch,
} from './app-header';

describe('AppHeader', () => {
  it('lays out the brand, entity, data year, search, actions and account', async () => {
    const onMenuClick = vi.fn();
    const onSearchChange = vi.fn();
    render(
      <AppHeader
        account={<AppHeaderAvatar initials="NB" label="Tài khoản Nguyễn Bình" />}
        actions={<button type="button">Thông báo</button>}
        brand={<span>Finny</span>}
        dataYear={<AppHeaderDataYear>Năm dữ liệu 2026</AppHeaderDataYear>}
        entity={<AppHeaderEntity label="Chọn pháp nhân" name="Công ty Hoàn Long" />}
        menuLabel="Mở menu"
        onMenuClick={onMenuClick}
        search={<AppHeaderSearch label="Tìm kiếm" onChange={onSearchChange} />}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Tìm kiếm' }), 'PC');
    expect([
      screen.getByRole('banner').textContent?.includes('Finny'),
      screen.getByRole('button', { name: 'Chọn pháp nhân: Công ty Hoàn Long' }).textContent,
      screen.getByRole('button', { name: 'Năm dữ liệu 2026' }).isConnected,
      screen.getByRole('button', { name: 'Tài khoản Nguyễn Bình' }).textContent,
      onMenuClick.mock.calls.length,
      onSearchChange.mock.lastCall,
    ]).toEqual([true, 'Công ty Hoàn Long', true, 'NB', 1, ['PC']]);
  });

  it('leaves out the parts it is not given', () => {
    render(<AppHeader brand={<span>Finny</span>} menuLabel="Mở menu" />);
    expect([
      screen.queryByRole('button', { name: 'Mở menu' }),
      screen.queryByRole('searchbox'),
    ]).toEqual([null, null]);
  });

  it('offers a search button where the search box does not fit', async () => {
    const onExpand = vi.fn();
    render(<AppHeaderSearch label="Tìm kiếm" onExpand={onExpand} />);
    await userEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
    expect(onExpand).toHaveBeenCalledTimes(1);
  });
});
